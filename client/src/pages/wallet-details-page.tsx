import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Wallet, Download, Upload, Trash2, RefreshCw, ExternalLink, Copy, Check, AlertTriangle, Loader2, TrendingUp } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";

type WalletDetails = {
  walletId: string;
  chain: string;
  address: string;
  publicKey: string;
  derivationPath: string;
  accountType: string | null;
  balance?: string;
  createdAt: string;
  balanceHistory?: Array<{
    date: string;
    balance: number;
  }>;
};

export default function WalletDetailsPage() {
  const [, params] = useRoute("/wallets/:walletId");
  const [, navigate] = useLocation();
  const walletId = params?.walletId;
  const [copied, setCopied] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [backupDialogOpen, setBackupDialogOpen] = useState(false);
  const [backupPassword, setBackupPassword] = useState("");
  const { toast } = useToast();

  const { data: wallet, isLoading, error, refetch } = useQuery<WalletDetails>({
    queryKey: ["/api/wallets", walletId],
    queryFn: async () => {
      const res = await fetch(`/api/wallets/${walletId}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch wallet");
      return res.json();
    },
    enabled: !!walletId,
  });

  const fetchBalanceMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("GET", `/api/wallets/${walletId}/balance`);
      return res.json();
    },
    onSuccess: () => {
      refetch();
      toast({
        title: "Balance Updated",
        description: "Wallet balance refreshed successfully",
      });
    },
  });

  const deleteWalletMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", `/api/wallets/${walletId}`, { password: deletePassword });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      toast({
        title: "Wallet Deleted",
        description: "Wallet has been removed successfully",
      });
      setDeleteDialogOpen(false);
      navigate("/wallets");
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete wallet",
        variant: "destructive",
      });
    },
  });

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copied!",
      description: `${label} copied to clipboard`,
    });
  };

  const downloadBackup = async () => {
    if (!backupPassword || !wallet) {
      toast({
        title: "Password Required",
        description: "Please enter your password to decrypt wallet keys",
        variant: "destructive",
      });
      return;
    }

    try {
      const res = await apiRequest("POST", `/api/wallets/${walletId}/backup`, { password: backupPassword });
      const data = await res.json();

      const backupData = {
        walletId: wallet.walletId,
        chain: wallet.chain,
        address: wallet.address,
        publicKey: wallet.publicKey,
        derivationPath: wallet.derivationPath,
        mnemonic: data.mnemonic,
        createdAt: wallet.createdAt,
      };

      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `zkencrypt-wallet-backup-${wallet.walletId.slice(0, 16)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({
        title: "Backup Downloaded",
        description: "Wallet backup file created successfully",
      });

      setBackupDialogOpen(false);
      setBackupPassword("");
    } catch (error: any) {
      toast({
        title: "Backup Failed",
        description: error.message || "Failed to create wallet backup",
        variant: "destructive",
      });
    }
  };

  const getExplorerUrl = (chain: string, address: string) => {
    switch (chain) {
      case "SOL":
        return `https://solscan.io/account/${address}`;
      case "STRK":
        return `https://voyager.online/contract/${address}`;
      case "ZEC":
        return `https://blockchair.com/zcash/address/${address}`;
      default:
        return "#";
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 max-w-6xl">
        <div className="text-center py-20">
          <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary mb-4" />
          <p className="font-mono text-muted-foreground">Loading wallet details...</p>
        </div>
      </div>
    );
  }

  if (error || !wallet) {
    return (
      <div className="container mx-auto p-6 max-w-6xl">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="font-mono">
            Failed to load wallet details. The wallet may not exist or you don't have permission to view it.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const balanceHistory = wallet.balanceHistory || [];

  return (
    <div className="container mx-auto p-6 max-w-6xl space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/wallets")}
            data-testid="button-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <Wallet className="h-7 w-7 text-primary" />
              <h1 className="text-3xl font-heading">Wallet Details</h1>
            </div>
            <p className="font-mono text-muted-foreground mt-1">
              Manage your {wallet.chain} wallet
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => fetchBalanceMutation.mutate()}
            variant="outline"
            size="sm"
            disabled={fetchBalanceMutation.isPending}
            data-testid="button-refresh-balance"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${fetchBalanceMutation.isPending ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-heading text-sm">Chain</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 font-mono text-lg">
              {wallet.chain}
            </Badge>
          </CardContent>
        </Card>

        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-heading text-sm">Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-heading text-2xl font-bold" data-testid="text-balance">
              {wallet.balance || "0.0000"} {wallet.chain}
            </p>
          </CardContent>
        </Card>

        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-heading text-sm">Created</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-sm" data-testid="text-created">
              {format(new Date(wallet.createdAt), "MMM dd, yyyy")}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Wallet Information</CardTitle>
          <CardDescription className="font-mono">
            Public wallet details and blockchain data
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-mono text-muted-foreground">WALLET ADDRESS</Label>
            <div className="flex items-center gap-2 p-3 rounded-md border border-card-border bg-card">
              <code className="flex-1 font-mono text-sm break-all" data-testid="text-address">
                {wallet.address}
              </code>
              <button
                onClick={() => copyToClipboard(wallet.address, "Address")}
                className="text-muted-foreground hover:text-foreground"
                data-testid="button-copy-address"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
              <a
                href={getExplorerUrl(wallet.chain, wallet.address)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
                data-testid="link-explorer"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-xs font-mono text-muted-foreground">PUBLIC KEY</Label>
              <code className="block p-3 rounded-md border border-card-border bg-card font-mono text-xs break-all">
                {wallet.publicKey}
              </code>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-mono text-muted-foreground">DERIVATION PATH</Label>
              <code className="block p-3 rounded-md border border-card-border bg-card font-mono text-xs">
                {wallet.derivationPath}
              </code>
            </div>
          </div>

          {wallet.accountType && (
            <div className="space-y-2">
              <Label className="text-xs font-mono text-muted-foreground">ACCOUNT TYPE</Label>
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 font-mono">
                {wallet.accountType}
              </Badge>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Balance History
          </CardTitle>
          <CardDescription className="font-mono">
            7-day balance trend for this wallet
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={balanceHistory}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis 
                dataKey="date" 
                stroke="rgba(255,255,255,0.6)"
                tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 12 }}
                tickFormatter={(value) => format(new Date(value), "MMM dd")}
              />
              <YAxis 
                stroke="rgba(255,255,255,0.6)"
                tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 12 }}
                label={{ value: wallet.chain, angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.6)' }}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#000', 
                  border: '1px solid rgba(210,253,132,0.2)',
                  borderRadius: '8px',
                }}
                labelStyle={{ color: '#fff' }}
                itemStyle={{ color: '#D2FD84' }}
              />
              <Line 
                type="monotone" 
                dataKey="balance" 
                stroke="#D2FD84" 
                strokeWidth={2}
                dot={{ fill: '#D2FD84', r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Wallet Actions</CardTitle>
          <CardDescription className="font-mono">
            Backup, import, or delete this wallet
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Dialog open={backupDialogOpen} onOpenChange={setBackupDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="w-full font-heading" data-testid="button-backup">
                <Download className="h-4 w-4 mr-2" />
                Backup Wallet
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="font-heading">Backup Wallet</DialogTitle>
                <DialogDescription className="font-mono">
                  Download encrypted wallet backup with seed phrase
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="font-mono text-xs">
                    Your password is required to decrypt and backup the wallet seed phrase. Keep this backup file secure!
                  </AlertDescription>
                </Alert>
                <div className="space-y-2">
                  <Label>Password</Label>
                  <Input
                    type="password"
                    value={backupPassword}
                    onChange={(e) => setBackupPassword(e.target.value)}
                    placeholder="Enter your password"
                    data-testid="input-backup-password"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setBackupDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={downloadBackup} data-testid="button-confirm-backup">
                  <Download className="h-4 w-4 mr-2" />
                  Download Backup
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Separator />

          <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="destructive" className="w-full font-heading" data-testid="button-delete">
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Wallet
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="font-heading">Delete Wallet</DialogTitle>
                <DialogDescription className="font-mono">
                  This action cannot be undone. Make sure you have a backup!
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="font-mono text-xs">
                    Deleting this wallet will permanently remove it. Ensure you have backed up your seed phrase before proceeding.
                  </AlertDescription>
                </Alert>
                <div className="space-y-2">
                  <Label>Confirm Password</Label>
                  <Input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter your password to confirm"
                    data-testid="input-delete-password"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  variant="destructive" 
                  onClick={() => deleteWalletMutation.mutate()}
                  disabled={deleteWalletMutation.isPending}
                  data-testid="button-confirm-delete"
                >
                  {deleteWalletMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete Wallet
                    </>
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>
    </div>
  );
}
