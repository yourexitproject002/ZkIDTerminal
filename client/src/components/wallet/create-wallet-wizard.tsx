import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Shield, Check, Copy, Download, ArrowRight, ArrowLeft, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { generateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import solanaLogo from "@assets/solana-logo.png";
import starknetLogo from "@assets/starknet-logo.png";
import zcashLogo from "@assets/zcash-logo.png";

interface CreateWalletWizardProps {
  onClose: () => void;
}

export default function CreateWalletWizard({ onClose }: CreateWalletWizardProps) {
  const [step, setStep] = useState(1);
  const [selectedChain, setSelectedChain] = useState<string>("");
  const [accountType, setAccountType] = useState<string>("openzeppelin");
  const [generatedMnemonic, setGeneratedMnemonic] = useState<string[]>([]);
  const [confirmationWords, setConfirmationWords] = useState<string[]>([]);
  // Track indices of selected words from shuffled array (not word values)
  const [selectedWordIndices, setSelectedWordIndices] = useState<number[]>([]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [createdWallet, setCreatedWallet] = useState<any>(null);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const CHAINS = [
    { id: "SOL", name: "Solana", logo: solanaLogo, gradient: "from-purple-500 to-pink-500" },
    { id: "STRK", name: "Starknet", logo: starknetLogo, gradient: "from-blue-500 to-cyan-500" },
    { id: "ZEC", name: "Zcash", logo: zcashLogo, gradient: "from-orange-500 to-yellow-500" },
  ];

  // CRITICAL: Reset confirmation state whenever mnemonic changes
  // This handles ALL navigation scenarios: forward, backward, regeneration
  useEffect(() => {
    setSelectedWordIndices([]);
  }, [confirmationWords]);

  const createWalletMutation = useMutation({
    mutationFn: async (data: { chain: string; accountType?: string; password: string; mnemonic: string }) => {
      const response = await apiRequest("POST", "/api/wallets", data);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      setCreatedWallet({ ...data, mnemonic: generatedMnemonic.join(" ") });
      setStep(6);
    },
    onError: (error: any) => {
      toast({
        title: "Wallet Creation Failed",
        description: error.message || "Failed to create wallet",
        variant: "destructive",
      });
    },
  });

  // Step 1: Chain Selection
  const handleChainSelect = (chain: string) => {
    setSelectedChain(chain);
  };

  const handleChainNext = () => {
    if (!selectedChain) {
      toast({
        title: "Select a Chain",
        description: "Please choose a blockchain network",
        variant: "destructive",
      });
      return;
    }
    
    // Generate REAL BIP39 mnemonic (128-bit entropy = 12 words)
    const mnemonic = generateMnemonic(wordlist);
    const words = mnemonic.split(" ");
    setGeneratedMnemonic(words);
    
    // For confirmation step, shuffle the words
    const shuffled = [...words].sort(() => Math.random() - 0.5);
    setConfirmationWords(shuffled); // useEffect will reset selectedWordIndices
    
    setStep(2);
  };

  // Step 2: Display Mnemonic
  const handleMnemonicNext = () => {
    // CRITICAL: Reset confirmation state when entering Step 3
    setSelectedWordIndices([]);
    setStep(3);
  };

  // Step 3: Confirm Mnemonic
  // Handle word selection by index (allows duplicate words)
  const handleWordSelect = (shuffleIndex: number) => {
    if (selectedWordIndices.includes(shuffleIndex)) {
      // Remove this specific selection
      setSelectedWordIndices(selectedWordIndices.filter(i => i !== shuffleIndex));
    } else {
      // Add this selection
      setSelectedWordIndices([...selectedWordIndices, shuffleIndex]);
    }
  };

  const handleConfirmationNext = () => {
    // Build the selected words array from indices
    const selectedWords = selectedWordIndices.map(index => confirmationWords[index]);
    
    // Validate: check length first
    if (selectedWords.length !== generatedMnemonic.length) {
      toast({
        title: "Incomplete Selection",
        description: `Please select all ${generatedMnemonic.length} words in order`,
        variant: "destructive",
      });
      return;
    }
    
    // Validate: check if words match in order
    const isCorrect = selectedWords.every((word, index) => word === generatedMnemonic[index]);
    
    if (!isCorrect) {
      toast({
        title: "Incorrect Order",
        description: "Please select the words in the correct order",
        variant: "destructive",
      });
      return;
    }
    
    if (selectedChain === "STRK") {
      setStep(4); // Account type selection for Starknet
    } else {
      setStep(5); // Password input
    }
  };

  // Step 4: Account Type (Starknet only)
  const handleAccountTypeNext = () => {
    setStep(5);
  };

  // Step 5: Password Input
  const handlePasswordNext = () => {
    if (password.length < 12) {
      toast({
        title: "Weak Password",
        description: "Password must be at least 12 characters",
        variant: "destructive",
      });
      return;
    }
    
    if (password !== confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "Please enter the same password twice",
        variant: "destructive",
      });
      return;
    }
    
    createWalletMutation.mutate({
      chain: selectedChain,
      accountType: selectedChain === "STRK" ? accountType : undefined,
      password,
      mnemonic: generatedMnemonic.join(" "), // Send the mnemonic we generated and user confirmed
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: "Copied to clipboard",
    });
  };

  const downloadBackup = () => {
    const backup = {
      chain: selectedChain,
      address: createdWallet?.address,
      mnemonic: createdWallet?.mnemonic,
      createdAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wallet-backup-${selectedChain}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const progressValue = (step / 6) * 100;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-white font-['Orbitron']">Create New Wallet</h2>
          <Badge className="bg-[#D2FD84]/20 text-[#D2FD84] border-[#D2FD84]/30">
            Step {step}/6
          </Badge>
        </div>
        <Progress value={progressValue} className="h-2" />
      </div>

      {/* Step 1: Chain Selection */}
      {step === 1 && (
        <Card className="bg-black/40 border-white/10">
          <CardHeader>
            <CardTitle className="text-white font-['Orbitron']">Select Blockchain</CardTitle>
            <CardDescription className="font-['Share_Tech_Mono']">
              Choose the blockchain network for your new wallet
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {CHAINS.map((chain) => (
                <button
                  key={chain.id}
                  onClick={() => handleChainSelect(chain.id)}
                  className={`p-6 rounded-lg border-2 transition-all ${
                    selectedChain === chain.id
                      ? "border-[#D2FD84] bg-[#D2FD84]/10"
                      : "border-white/10 bg-black/60 hover:border-white/20"
                  }`}
                  data-testid={`button-chain-${chain.id}`}
                >
                  <div className="text-center space-y-3">
                    <div className="flex justify-center mb-2">
                      <img 
                        src={chain.logo} 
                        alt={`${chain.name} logo`}
                        className="h-16 w-16 object-contain"
                      />
                    </div>
                    <h3 className="text-white font-['Orbitron'] font-bold">{chain.name}</h3>
                    <p className="text-white/60 text-sm font-['Share_Tech_Mono']">{chain.id}</p>
                  </div>
                  {selectedChain === chain.id && (
                    <div className="mt-3 flex justify-center">
                      <Check className="w-5 h-5 text-[#D2FD84]" />
                    </div>
                  )}
                </button>
              ))}
            </div>
            <Button
              onClick={handleChainNext}
              className="w-full bg-[#D2FD84] text-black hover:bg-[#D2FD84]/90 font-['Orbitron'] font-bold"
              data-testid="button-chain-next"
            >
              Next: Generate Seed Phrase <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Display Mnemonic */}
      {step === 2 && (
        <Card className="bg-black/40 border-white/10">
          <CardHeader>
            <CardTitle className="text-white font-['Orbitron']">Your Seed Phrase</CardTitle>
            <CardDescription className="font-['Share_Tech_Mono']">
              Write down these 12 words in order. Keep them safe and NEVER share them!
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <div className="text-red-400 font-['Share_Tech_Mono'] text-sm">
                <p className="font-bold">CRITICAL: Save your seed phrase!</p>
                <p>Anyone with these words can access your funds. Store them offline in a secure location.</p>
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-3">
              {generatedMnemonic.map((word, index) => (
                <div
                  key={index}
                  className="bg-black/60 border border-white/10 rounded-lg p-3 font-['Share_Tech_Mono']"
                  data-testid={`word-${index + 1}`}
                >
                  <span className="text-white/40 text-xs mr-2">{index + 1}.</span>
                  <span className="text-white">{word}</span>
                </div>
              ))}
            </div>

            <Button
              onClick={() => copyToClipboard(generatedMnemonic.join(" "))}
              variant="outline"
              className="w-full border-white/20 text-white hover:bg-white/10"
              data-testid="button-copy-mnemonic"
            >
              <Copy className="mr-2 w-4 h-4" /> Copy to Clipboard
            </Button>

            <div className="flex gap-3">
              <Button
                onClick={() => setStep(1)}
                variant="outline"
                className="flex-1 border-white/20 text-white"
                data-testid="button-back"
              >
                <ArrowLeft className="mr-2 w-4 h-4" /> Back
              </Button>
              <Button
                onClick={handleMnemonicNext}
                className="flex-1 bg-[#D2FD84] text-black hover:bg-[#D2FD84]/90 font-['Orbitron'] font-bold"
                data-testid="button-mnemonic-next"
              >
                Next: Confirm Phrase <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Confirm Mnemonic */}
      {step === 3 && (
        <Card className="bg-black/40 border-white/10">
          <CardHeader>
            <CardTitle className="text-white font-['Orbitron']">Confirm Seed Phrase</CardTitle>
            <CardDescription className="font-['Share_Tech_Mono']">
              Click the words in the correct order to verify you saved them
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Selected words */}
            <div className="min-h-[80px] bg-black/60 border border-white/10 rounded-lg p-4">
              <div className="flex flex-wrap gap-2">
                {selectedWordIndices.length === 0 ? (
                  <p className="text-white/40 font-['Share_Tech_Mono'] text-sm">Click words below in correct order</p>
                ) : (
                  selectedWordIndices.map((shuffleIndex, position) => (
                    <Badge
                      key={position}
                      className="bg-[#D2FD84]/20 text-[#D2FD84] border-[#D2FD84]/30 cursor-pointer"
                      onClick={() => handleWordSelect(shuffleIndex)}
                      data-testid={`selected-word-${position}`}
                    >
                      {position + 1}. {confirmationWords[shuffleIndex]}
                    </Badge>
                  ))
                )}
              </div>
            </div>

            {/* Shuffled words */}
            <div className="grid grid-cols-3 gap-2">
              {confirmationWords.map((word, index) => (
                <Button
                  key={index}
                  onClick={() => handleWordSelect(index)}
                  variant="outline"
                  className={`border-white/20 ${
                    selectedWordIndices.includes(index)
                      ? "opacity-30 cursor-not-allowed"
                      : "hover:bg-[#D2FD84]/10 hover:border-[#D2FD84]/30"
                  }`}
                  disabled={selectedWordIndices.includes(index)}
                  data-testid={`word-option-${index}`}
                >
                  {word}
                </Button>
              ))}
            </div>

            <div className="flex gap-3">
              <Button
                onClick={() => {
                  setSelectedWordIndices([]);
                  setStep(2);
                }}
                variant="outline"
                className="flex-1 border-white/20 text-white"
                data-testid="button-back"
              >
                <ArrowLeft className="mr-2 w-4 h-4" /> Back
              </Button>
              <Button
                onClick={handleConfirmationNext}
                disabled={selectedWordIndices.length !== 12}
                className="flex-1 bg-[#D2FD84] text-black hover:bg-[#D2FD84]/90 font-['Orbitron'] font-bold"
                data-testid="button-confirm-next"
              >
                Next <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Account Type (Starknet only) */}
      {step === 4 && selectedChain === "STRK" && (
        <Card className="bg-black/40 border-white/10">
          <CardHeader>
            <CardTitle className="text-white font-['Orbitron']">Select Account Type</CardTitle>
            <CardDescription className="font-['Share_Tech_Mono']">
              Choose the Starknet account implementation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                onClick={() => setAccountType("openzeppelin")}
                className={`p-6 rounded-lg border-2 transition-all text-left ${
                  accountType === "openzeppelin"
                    ? "border-[#D2FD84] bg-[#D2FD84]/10"
                    : "border-white/10 bg-black/60 hover:border-white/20"
                }`}
                data-testid="button-account-openzeppelin"
              >
                <h3 className="text-white font-['Orbitron'] font-bold mb-2">OpenZeppelin</h3>
                <p className="text-white/60 text-sm font-['Share_Tech_Mono']">
                  Standard account implementation with advanced security features
                </p>
                {accountType === "openzeppelin" && (
                  <div className="mt-3">
                    <Check className="w-5 h-5 text-[#D2FD84]" />
                  </div>
                )}
              </button>

              <button
                onClick={() => setAccountType("argentx")}
                className={`p-6 rounded-lg border-2 transition-all text-left ${
                  accountType === "argentx"
                    ? "border-[#D2FD84] bg-[#D2FD84]/10"
                    : "border-white/10 bg-black/60 hover:border-white/20"
                }`}
                data-testid="button-account-argentx"
              >
                <h3 className="text-white font-['Orbitron'] font-bold mb-2">Argent X</h3>
                <p className="text-white/60 text-sm font-['Share_Tech_Mono']">
                  Smart wallet with guardian recovery and transaction limits
                </p>
                {accountType === "argentx" && (
                  <div className="mt-3">
                    <Check className="w-5 h-5 text-[#D2FD84]" />
                  </div>
                )}
              </button>
            </div>

            <div className="flex gap-3">
              <Button
                onClick={() => {
                  setSelectedWordIndices([]);
                  setStep(3);
                }}
                variant="outline"
                className="flex-1 border-white/20 text-white"
                data-testid="button-back"
              >
                <ArrowLeft className="mr-2 w-4 h-4" /> Back
              </Button>
              <Button
                onClick={handleAccountTypeNext}
                className="flex-1 bg-[#D2FD84] text-black hover:bg-[#D2FD84]/90 font-['Orbitron'] font-bold"
                data-testid="button-account-type-next"
              >
                Next: Set Password <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 5: Password Input */}
      {step === 5 && (
        <Card className="bg-black/40 border-white/10">
          <CardHeader>
            <CardTitle className="text-white font-['Orbitron']">Set Encryption Password</CardTitle>
            <CardDescription className="font-['Share_Tech_Mono']">
              Protect your wallet with a strong password
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-[#D2FD84]/10 border border-[#D2FD84]/20 rounded-lg p-4 flex items-start gap-3">
              <Shield className="w-5 h-5 text-[#D2FD84] flex-shrink-0 mt-0.5" />
              <div className="text-[#D2FD84] font-['Share_Tech_Mono'] text-sm">
                <p>Your wallet will be encrypted with this password. You'll need it for every transaction.</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-white font-['Share_Tech_Mono']">Password</Label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password (min 12 characters)"
                className="bg-black/60 border-white/20 text-white"
                data-testid="input-password"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-white font-['Share_Tech_Mono']">Confirm Password</Label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="bg-black/60 border-white/20 text-white"
                data-testid="input-confirm-password"
              />
            </div>

            <div className="flex gap-3">
              <Button
                onClick={() => {
                  const prevStep = selectedChain === "STRK" ? 4 : 3;
                  if (prevStep === 3) {
                    setSelectedWordIndices([]);
                  }
                  setStep(prevStep);
                }}
                variant="outline"
                className="flex-1 border-white/20 text-white"
                data-testid="button-back"
              >
                <ArrowLeft className="mr-2 w-4 h-4" /> Back
              </Button>
              <Button
                onClick={handlePasswordNext}
                disabled={createWalletMutation.isPending}
                className="flex-1 bg-[#D2FD84] text-black hover:bg-[#D2FD84]/90 font-['Orbitron'] font-bold"
                data-testid="button-create-wallet"
              >
                {createWalletMutation.isPending ? "Creating Wallet..." : "Create Wallet"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 6: Success */}
      {step === 6 && createdWallet && (
        <Card className="bg-black/40 border-[#D2FD84]/30">
          <CardHeader>
            <div className="text-center space-y-3">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-[#D2FD84]/20 rounded-full">
                <Check className="w-8 h-8 text-[#D2FD84]" />
              </div>
              <CardTitle className="text-white font-['Orbitron']">Wallet Created Successfully!</CardTitle>
              <CardDescription className="font-['Share_Tech_Mono']">
                Your {selectedChain} wallet is ready to use
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-black/60 border border-white/10 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-white/60 font-['Share_Tech_Mono'] text-sm">Address</span>
                <Button
                  onClick={() => copyToClipboard(createdWallet.address)}
                  variant="ghost"
                  size="sm"
                  className="h-6"
                  data-testid="button-copy-address"
                >
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
              <p className="text-white font-['Share_Tech_Mono'] text-sm break-all">
                {createdWallet.address}
              </p>
            </div>

            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <div className="text-red-400 font-['Share_Tech_Mono'] text-sm">
                <p className="font-bold">Backup Your Seed Phrase!</p>
                <p>This is your last chance to save it. You won't see it again.</p>
              </div>
            </div>

            <Button
              onClick={downloadBackup}
              variant="outline"
              className="w-full border-white/20 text-white hover:bg-white/10"
              data-testid="button-download-backup"
            >
              <Download className="mr-2 w-4 h-4" /> Download Backup JSON
            </Button>

            <Button
              onClick={onClose}
              className="w-full bg-[#D2FD84] text-black hover:bg-[#D2FD84]/90 font-['Orbitron'] font-bold"
              data-testid="button-finish"
            >
              Finish & View Wallet
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
