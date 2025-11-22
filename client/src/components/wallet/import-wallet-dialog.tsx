import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { FileUp, Key, AlertTriangle } from "lucide-react";

interface ImportWalletDialogProps {
  open: boolean;
  onClose: () => void;
}

export default function ImportWalletDialog({ open, onClose }: ImportWalletDialogProps) {
  const [importMethod, setImportMethod] = useState<"file" | "mnemonic">("file");
  const [jsonFile, setJsonFile] = useState<File | null>(null);
  const [mnemonic, setMnemonic] = useState("");
  const [password, setPassword] = useState("");
  const [chain, setChain] = useState<string>("SOL");
  const [error, setError] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const importMutation = useMutation({
    mutationFn: async ({ mnemonic, password, chain }: { mnemonic: string; password: string; chain: string }) => {
      const response = await apiRequest("POST", "/api/wallets", {
        mnemonic,
        password,
        chain,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      toast({
        title: "Wallet imported successfully",
        description: `Your ${chain} wallet has been imported`,
      });
      handleClose();
    },
    onError: (error: any) => {
      setError(error.message || "Failed to import wallet");
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const backup = JSON.parse(text);

      if (!backup.mnemonic || !backup.chain) {
        setError("Invalid backup file - missing mnemonic or chain");
        return;
      }

      setJsonFile(file);
      setMnemonic(backup.mnemonic);
      setChain(backup.chain);
      setError("");
    } catch (err) {
      setError("Failed to read backup file - invalid JSON");
    }
  };

  const handleImport = () => {
    if (!mnemonic.trim()) {
      setError("Mnemonic is required");
      return;
    }

    if (!password.trim()) {
      setError("Password is required to encrypt wallet");
      return;
    }

    const words = mnemonic.trim().split(/\s+/);
    if (![12, 24].includes(words.length)) {
      setError("Mnemonic must be 12 or 24 words");
      return;
    }

    importMutation.mutate({ mnemonic: mnemonic.trim(), password, chain });
  };

  const handleClose = () => {
    setJsonFile(null);
    setMnemonic("");
    setPassword("");
    setChain("SOL");
    setError("");
    setImportMethod("file");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="bg-black border-white/10 max-w-xl" data-testid="dialog-import-wallet">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl text-primary">Import Wallet</DialogTitle>
          <DialogDescription className="font-mono text-muted-foreground">
            Import an existing wallet from backup file or seed phrase
          </DialogDescription>
        </DialogHeader>

        <Tabs value={importMethod} onValueChange={(v) => setImportMethod(v as "file" | "mnemonic")} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="file" className="font-mono" data-testid="tab-import-file">
              <FileUp className="h-4 w-4 mr-2" />
              From Backup File
            </TabsTrigger>
            <TabsTrigger value="mnemonic" className="font-mono" data-testid="tab-import-mnemonic">
              <Key className="h-4 w-4 mr-2" />
              From Seed Phrase
            </TabsTrigger>
          </TabsList>

          <TabsContent value="file" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="backup-file" className="font-mono">
                Backup JSON File
              </Label>
              <Input
                id="backup-file"
                type="file"
                accept=".json"
                onChange={handleFileUpload}
                className="font-mono cursor-pointer file:cursor-pointer file:mr-4 file:rounded-md file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-mono file:text-primary-foreground"
                data-testid="input-backup-file"
              />
              {jsonFile && (
                <p className="text-xs font-mono text-primary">
                  ✓ Loaded: {jsonFile.name}
                </p>
              )}
            </div>

            {jsonFile && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="file-chain" className="font-mono">
                    Blockchain
                  </Label>
                  <Input
                    id="file-chain"
                    value={chain}
                    disabled
                    className="font-mono bg-muted"
                    data-testid="input-file-chain"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="file-password" className="font-mono">
                    Password <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="file-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password to encrypt wallet"
                    className="font-mono"
                    data-testid="input-file-password"
                  />
                  <p className="text-xs font-mono text-muted-foreground">
                    This password will encrypt your imported wallet
                  </p>
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="mnemonic" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="mnemonic" className="font-mono">
                Seed Phrase (12 or 24 words) <span className="text-destructive">*</span>
              </Label>
              <textarea
                id="mnemonic"
                value={mnemonic}
                onChange={(e) => setMnemonic(e.target.value)}
                placeholder="word1 word2 word3 ..."
                className="w-full min-h-24 px-3 py-2 rounded-md border border-input bg-background font-mono text-sm"
                data-testid="input-mnemonic"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="mnemonic-chain" className="font-mono">
                Blockchain <span className="text-destructive">*</span>
              </Label>
              <Select value={chain} onValueChange={setChain}>
                <SelectTrigger className="font-mono" data-testid="select-chain">
                  <SelectValue placeholder="Select blockchain" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SOL">Solana (SOL)</SelectItem>
                  <SelectItem value="STRK">Starknet (STRK)</SelectItem>
                  <SelectItem value="ZEC">Zcash (ZEC)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="mnemonic-password" className="font-mono">
                Password <span className="text-destructive">*</span>
              </Label>
              <Input
                id="mnemonic-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password to encrypt wallet"
                className="font-mono"
                data-testid="input-mnemonic-password"
              />
              <p className="text-xs font-mono text-muted-foreground">
                This password will encrypt your imported wallet
              </p>
            </div>
          </TabsContent>
        </Tabs>

        {error && (
          <Alert variant="destructive" data-testid="alert-import-error">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="font-mono">{error}</AlertDescription>
          </Alert>
        )}

        <Alert className="border-primary/30 bg-primary/10">
          <AlertTriangle className="h-4 w-4 text-primary" />
          <AlertDescription className="font-mono text-sm">
            <strong>Security Warning:</strong> Your seed phrase will be encrypted with your password. Never share your seed phrase or password with anyone.
          </AlertDescription>
        </Alert>

        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={handleClose} className="font-heading" data-testid="button-cancel-import">
            Cancel
          </Button>
          <Button
            onClick={handleImport}
            disabled={importMutation.isPending || !mnemonic || !password}
            className="font-heading"
            data-testid="button-confirm-import"
          >
            {importMutation.isPending ? "Importing..." : "Import Wallet"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
