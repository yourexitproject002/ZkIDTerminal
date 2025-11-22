import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ArrowDownUp, Wallet, Shield, AlertCircle, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface Wallet {
  id: number;
  walletId: string;
  chain: string;
  address: string;
}

interface JupiterQuote {
  formattedOutput: string;
  price: string;
  priceImpactPct: string;
  routePlan: Array<{
    swapInfo: {
      label: string;
    };
  }>;
}

const TOKENS = [
  { symbol: "SOL", name: "Solana", icon: "◎" },
  { symbol: "USDC", name: "USD Coin", icon: "$" },
  { symbol: "USDT", name: "Tether", icon: "$" },
  { symbol: "RAY", name: "Raydium", icon: "⚡" },
  { symbol: "SRM", name: "Serum", icon: "🔷" },
];

export default function SwapPage() {
  const { toast } = useToast();
  const [selectedWallet, setSelectedWallet] = useState("");
  const [fromToken, setFromToken] = useState("SOL");
  const [toToken, setToToken] = useState("USDC");
  const [fromAmount, setFromAmount] = useState("");
  const [slippage, setSlippage] = useState("0.5");
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState("");
  const [quote, setQuote] = useState<JupiterQuote | null>(null);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const { data: wallets = [] } = useQuery<Wallet[]>({
    queryKey: ['/api/wallets'],
  });

  const swapMutation = useMutation({
    mutationFn: async (swapData: any) => {
      const res = await apiRequest('POST', '/api/swaps', swapData);
      return await res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/swaps'] });
      toast({
        title: "Swap Initiated",
        description: `${fromToken} → ${toToken} swap created ${isPrivate ? "with privacy mode" : ""}`,
      });
      setFromAmount("");
      setPassword("");
    },
    onError: (error: any) => {
      toast({
        title: "Swap Failed",
        description: error.message || "Failed to execute swap",
        variant: "destructive",
      });
    },
  });

  const handleSwap = () => {
    if (!selectedWallet || !fromAmount || !password) {
      toast({
        title: "Missing Fields",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    if (fromToken === toToken) {
      toast({
        title: "Invalid Tokens",
        description: "From and To tokens must be different",
        variant: "destructive",
      });
      return;
    }

    swapMutation.mutate({
      walletId: selectedWallet,
      fromToken,
      toToken,
      fromAmount,
      isPrivate,
      slippage,
      password,
    });
  };

  const handleSwapTokens = () => {
    const temp = fromToken;
    setFromToken(toToken);
    setToToken(temp);
  };

  // Fetch Jupiter quote when inputs change
  useEffect(() => {
    const fetchQuote = async () => {
      if (!fromAmount || parseFloat(fromAmount) <= 0 || fromToken === toToken) {
        setQuote(null);
        setQuoteError(null);
        return;
      }

      setIsLoadingQuote(true);
      setQuoteError(null);

      try {
        const params = new URLSearchParams({
          fromToken,
          toToken,
          amount: fromAmount,
          slippage,
        });

        const response = await fetch(`/api/jupiter/quote?${params.toString()}`, {
          credentials: 'include',
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'Failed to fetch quote');
        }

        const quoteData: JupiterQuote = await response.json();
        setQuote(quoteData);
      } catch (error: any) {
        console.error('Quote fetch error:', error);
        setQuoteError(error.message || 'Failed to fetch quote');
        setQuote(null);
      } finally {
        setIsLoadingQuote(false);
      }
    };

    // Debounce quote fetching
    const timeoutId = setTimeout(fetchQuote, 500);
    return () => clearTimeout(timeoutId);
  }, [fromToken, toToken, fromAmount, slippage]);

  const estimatedOutput = quote?.formattedOutput || "—";
  const priceImpact = quote?.priceImpactPct || "—";
  const route = quote?.routePlan?.[0]?.swapInfo?.label || null;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-white font-['Orbitron']" data-testid="heading-swap">
          DEX SWAP
        </h1>
        <p className="text-white/60 mt-2 font-['Share_Tech_Mono']">
          Private token swaps with zero-knowledge proofs
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card className="bg-black/40 border-white/10" data-testid="card-swap-interface">
            <CardHeader>
              <CardTitle className="text-white font-['Orbitron']">Swap Interface</CardTitle>
              <CardDescription className="font-['Share_Tech_Mono']">
                Trade tokens with optional privacy mode
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label className="text-white/80 font-['Share_Tech_Mono']">Wallet</Label>
                <Select value={selectedWallet} onValueChange={setSelectedWallet}>
                  <SelectTrigger className="bg-black/60 border-white/20 text-white" data-testid="select-wallet">
                    <SelectValue placeholder="Select wallet" />
                  </SelectTrigger>
                  <SelectContent className="bg-black border-white/20">
                    {wallets.map((wallet) => (
                      <SelectItem key={wallet.id} value={wallet.walletId} data-testid={`option-wallet-${wallet.id}`}>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="border-[#D2FD84]/30">
                            {wallet.chain}
                          </Badge>
                          <span className="font-['Share_Tech_Mono'] text-sm">
                            {wallet.address.substring(0, 8)}...{wallet.address.substring(wallet.address.length - 6)}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-4">
                <div className="bg-black/60 border border-white/10 rounded-lg p-4 space-y-3" data-testid="section-from-token">
                  <div className="flex items-center justify-between">
                    <Label className="text-white/60 font-['Share_Tech_Mono'] text-sm">From</Label>
                  </div>
                  <div className="flex items-center gap-3">
                    <Select value={fromToken} onValueChange={setFromToken}>
                      <SelectTrigger className="w-[140px] bg-black/60 border-white/20" data-testid="select-from-token">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-black border-white/20">
                        {TOKENS.map((token) => (
                          <SelectItem key={token.symbol} value={token.symbol} data-testid={`option-from-${token.symbol}`}>
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{token.icon}</span>
                              <span className="font-['Share_Tech_Mono']">{token.symbol}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      placeholder="0.00"
                      value={fromAmount}
                      onChange={(e) => setFromAmount(e.target.value)}
                      className="flex-1 bg-transparent border-none text-white text-2xl font-['Orbitron'] placeholder:text-white/30"
                      data-testid="input-from-amount"
                    />
                  </div>
                </div>

                <div className="flex justify-center">
                  <Button
                    size="icon"
                    variant="outline"
                    className="border-white/20 hover:bg-white/10 rounded-full"
                    onClick={handleSwapTokens}
                    data-testid="button-swap-tokens"
                  >
                    <ArrowDownUp className="w-4 h-4 text-[#D2FD84]" />
                  </Button>
                </div>

                <div className="bg-black/60 border border-white/10 rounded-lg p-4 space-y-3" data-testid="section-to-token">
                  <div className="flex items-center justify-between">
                    <Label className="text-white/60 font-['Share_Tech_Mono'] text-sm">To</Label>
                  </div>
                  <div className="flex items-center gap-3">
                    <Select value={toToken} onValueChange={setToToken}>
                      <SelectTrigger className="w-[140px] bg-black/60 border-white/20" data-testid="select-to-token">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-black border-white/20">
                        {TOKENS.map((token) => (
                          <SelectItem key={token.symbol} value={token.symbol} data-testid={`option-to-${token.symbol}`}>
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{token.icon}</span>
                              <span className="font-['Share_Tech_Mono']">{token.symbol}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="flex-1 flex items-center gap-2">
                      {isLoadingQuote ? (
                        <Loader2 className="w-4 h-4 text-[#D2FD84] animate-spin" />
                      ) : null}
                      <span className="text-white/40 text-xl font-['Orbitron']" data-testid="text-to-amount">
                        {estimatedOutput}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <Label className="text-white/80 font-['Share_Tech_Mono']">Slippage Tolerance (%)</Label>
                  <Input
                    type="number"
                    value={slippage}
                    onChange={(e) => setSlippage(e.target.value)}
                    className="w-24 bg-black/60 border-white/20 text-white text-center"
                    data-testid="input-slippage"
                  />
                </div>

                <div className="flex items-center justify-between p-4 bg-black/40 border border-white/10 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Shield className={`w-5 h-5 ${isPrivate ? 'text-[#D2FD84]' : 'text-white/40'}`} />
                    <div>
                      <Label className="text-white font-['Share_Tech_Mono']" data-testid="label-privacy-mode">
                        Privacy Mode
                      </Label>
                      <p className="text-white/50 text-xs font-['Share_Tech_Mono']">
                        Encrypt amounts with zero-knowledge proofs
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={isPrivate}
                    onCheckedChange={setIsPrivate}
                    data-testid="switch-privacy-mode"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-white/80 font-['Share_Tech_Mono']">Password</Label>
                  <Input
                    type="password"
                    placeholder="Enter password to decrypt wallet"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-black/60 border-white/20 text-white"
                    data-testid="input-password"
                  />
                </div>
              </div>

              <Button
                className="w-full bg-[#D2FD84] text-black hover:bg-[#D2FD84]/90 font-['Orbitron'] font-bold"
                onClick={handleSwap}
                disabled={swapMutation.isPending}
                data-testid="button-execute-swap"
              >
                {swapMutation.isPending ? "Executing Swap..." : "Execute Swap"}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="bg-black/40 border-white/10" data-testid="card-swap-details">
            <CardHeader>
              <CardTitle className="text-white font-['Orbitron'] text-lg">Swap Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {quoteError && (
                <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-red-400" />
                  <span className="text-red-400 font-['Share_Tech_Mono'] text-sm">{quoteError}</span>
                </div>
              )}
              
              <div className="flex items-center justify-between py-2 border-b border-white/10">
                <span className="text-white/60 font-['Share_Tech_Mono'] text-sm">Estimated Output</span>
                <span className="text-white font-['Share_Tech_Mono']" data-testid="text-estimated-output">
                  {isLoadingQuote ? (
                    <Loader2 className="w-4 h-4 text-[#D2FD84] animate-spin inline" />
                  ) : (
                    `${estimatedOutput} ${toToken}`
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/10">
                <span className="text-white/60 font-['Share_Tech_Mono'] text-sm">Price Impact</span>
                <span className={`font-['Share_Tech_Mono'] ${
                  priceImpact !== "—" && parseFloat(priceImpact) > 5 
                    ? 'text-red-400' 
                    : priceImpact !== "—" && parseFloat(priceImpact) > 1
                    ? 'text-yellow-400'
                    : 'text-[#D2FD84]'
                }`} data-testid="text-price-impact">
                  {isLoadingQuote ? (
                    <Loader2 className="w-4 h-4 animate-spin inline" />
                  ) : (
                    priceImpact !== "—" ? `${priceImpact}%` : priceImpact
                  )}
                </span>
              </div>
              {route && (
                <div className="flex items-center justify-between py-2 border-b border-white/10">
                  <span className="text-white/60 font-['Share_Tech_Mono'] text-sm">Route</span>
                  <Badge variant="outline" className="border-[#D2FD84]/30 text-[#D2FD84]" data-testid="badge-route">
                    {route}
                  </Badge>
                </div>
              )}
              <div className="flex items-center justify-between py-2 border-b border-white/10">
                <span className="text-white/60 font-['Share_Tech_Mono'] text-sm">Slippage</span>
                <span className="text-white font-['Share_Tech_Mono']" data-testid="text-slippage-display">
                  {slippage}%
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-white/60 font-['Share_Tech_Mono'] text-sm">Privacy</span>
                {isPrivate ? (
                  <Badge className="bg-[#D2FD84]/20 text-[#D2FD84] border-[#D2FD84]/30" data-testid="badge-privacy-enabled">
                    <Shield className="w-3 h-3 mr-1" />
                    ENABLED
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-white/20 text-white/60" data-testid="badge-privacy-disabled">
                    DISABLED
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-black/40 border-white/10 border-[#D2FD84]/30" data-testid="card-privacy-info">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[#D2FD84] mt-0.5" />
                <div className="space-y-1">
                  <p className="text-white font-['Share_Tech_Mono'] text-sm font-bold">
                    Privacy Mode
                  </p>
                  <p className="text-white/60 font-['Share_Tech_Mono'] text-xs">
                    Encrypts swap amounts using FHE and generates zero-knowledge proofs for complete transaction privacy.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
