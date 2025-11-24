import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle } from "lucide-react";
import { Plus, Copy, Trash2, RefreshCw, ExternalLink, Eye, FileUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { type Wallet } from "@shared/schema";
import CreateWalletWizard from "@/components/wallet/create-wallet-wizard";
import ImportWalletDialog from "@/components/wallet/import-wallet-dialog";

interface WalletWithBalance extends Wallet {
  balance?: number;
  balanceLoading?: boolean;
}

export default function WalletsPage() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch wallets
  const { data: wallets, isLoading: walletsLoading, error: walletsError } = useQuery<WalletWithBalance[]>({
    queryKey: ["/api/wallets"],
  });

  // Fetch balance mutation
  const fetchBalanceMutation = useMutation({
    mutationFn: async (walletId: string) => {
      const response = await apiRequest("GET", `/api/wallets/${walletId}/balance`);
      return response.json();
    },
    onSuccess: (data, walletId) => {
      queryClient.setQueryData(["/api/wallets"], (old: WalletWithBalance[] | undefined) => {
        if (!old) return old;
        return old.map(w => w.walletId === walletId ? { ...w, balance: data.balance } : w);
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error Fetching Balance",
        description: error.message || "Failed to fetch balance",
        variant: "destructive",
      });
    },
  });

  // Delete wallet mutation
  const deleteWalletMutation = useMutation({
    mutationFn: async ({ walletId, password }: { walletId: string; password: string }) => {
      const response = await apiRequest("DELETE", `/api/wallets/${walletId}`, { password });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      toast({
        title: "Wallet Deleted",
        description: "Wallet has been removed successfully",
      });
      setIsDeleteOpen(false);
      setSelectedWallet(null);
      setDeletePassword("");
    },
    onError: (error: any) => {
      toast({
        title: "Error Deleting Wallet",
        description: error.message || "Failed to delete wallet",
        variant: "destructive",
      });
    },
  });

  const handleDeleteClick = (walletId: string) => {
    setSelectedWallet(walletId);
    setIsDeleteOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!deletePassword.trim()) {
      toast({
        title: "Password Required",
        description: "Please enter your password to delete wallet",
        variant: "destructive",
      });
      return;
    }

    if (selectedWallet) {
      deleteWalletMutation.mutate({ walletId: selectedWallet, password: deletePassword });
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: `${label} copied to clipboard`,
    });
  };

  // All chains use the same neon green cyberpunk color scheme
  const getChainColor = () => {
    return "bg-primary/20 text-primary border-primary/30";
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

  return (
    <div className="p-8 space-y-8" data-testid="page-wallets">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading font-black text-4xl text-primary mb-2">
            Wallets
          </h1>
          <p className="font-mono text-muted-foreground">
            Manage your multi-blockchain wallets (SOL, STRK, ZEC)
          </p>
        </div>

        <div className="flex gap-3">
          <Button onClick={() => setIsCreateOpen(true)} className="font-heading" data-testid="button-add-wallet">
            <Plus className="mr-2 h-4 w-4" />
            Add Wallet
          </Button>
          <Button variant="outline" onClick={() => setIsImportOpen(true)} className="font-heading" data-testid="button-import-wallet">
            <FileUp className="mr-2 h-4 w-4" />
            Import Wallet
          </Button>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="bg-black border-white/10 max-w-2xl max-h-[90vh] overflow-y-auto">
            <CreateWalletWizard onClose={() => setIsCreateOpen(false)} />
          </DialogContent>
        </Dialog>

        <ImportWalletDialog open={isImportOpen} onClose={() => setIsImportOpen(false)} />
      </div>

      {walletsLoading && (
        <Card className="border-card-border">
          <CardContent className="p-12">
            <div className="flex items-center justify-center">
              <RefreshCw className="h-8 w-8 animate-spin text-primary" />
              <span className="ml-3 font-mono text-muted-foreground">Loading wallets...</span>
            </div>
          </CardContent>
        </Card>
      )}

      {walletsError && (
        <Card className="border-destructive/50 bg-destructive/10">
          <CardContent className="p-6">
            <p className="font-mono text-destructive">
              Error loading wallets: {(walletsError as any).message}
            </p>
          </CardContent>
        </Card>
      )}

      {!walletsLoading && !walletsError && wallets && wallets.length === 0 && (
        <Card className="border-card-border">
          <CardContent className="p-12">
            <div className="text-center">
              <p className="font-mono text-muted-foreground mb-4">No wallets yet</p>
              <Button
                variant="outline"
                className="font-heading"
                onClick={() => setIsCreateOpen(true)}
                data-testid="button-create-first-wallet"
              >
                Create your first wallet
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!walletsLoading && wallets && wallets.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {wallets.map((wallet) => (
            <Card
              key={wallet.walletId}
              className="border-card-border hover-elevate transition-all"
              data-testid={`card-wallet-${wallet.walletId}`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <span
                    className={`px-3 py-1 rounded-md text-xs font-mono font-semibold border ${getChainColor()}`}
                  >
                    {wallet.chain}
                  </span>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => fetchBalanceMutation.mutate(wallet.walletId)}
                      disabled={fetchBalanceMutation.isPending}
                      data-testid={`button-refresh-balance-${wallet.walletId}`}
                    >
                      <RefreshCw className={`h-4 w-4 ${fetchBalanceMutation.isPending ? 'animate-spin' : ''}`} />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => window.open(getExplorerUrl(wallet.chain, wallet.address), "_blank")}
                      data-testid={`button-explorer-${wallet.walletId}`}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 hover:text-destructive"
                      onClick={() => handleDeleteClick(wallet.walletId)}
                      data-testid={`button-delete-${wallet.walletId}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-mono text-muted-foreground">Address</label>
                    <div className="flex items-center gap-2 mt-1">
                      <code className="text-sm font-mono flex-1 truncate" data-testid={`text-address-${wallet.walletId}`}>
                        {wallet.address.slice(0, 12)}...{wallet.address.slice(-8)}
                      </code>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6"
                        onClick={() => copyToClipboard(wallet.address, "Address")}
                        data-testid={`button-copy-address-${wallet.walletId}`}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-mono text-muted-foreground">Balance</label>
                    <div className="mt-1">
                      {wallet.balance !== undefined ? (
                        <p className="text-2xl font-heading font-bold text-primary" data-testid={`text-balance-${wallet.walletId}`}>
                          {wallet.balance.toFixed(6)} {wallet.chain}
                        </p>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="font-mono text-xs"
                          onClick={() => fetchBalanceMutation.mutate(wallet.walletId)}
                          disabled={fetchBalanceMutation.isPending}
                          data-testid={`button-fetch-balance-${wallet.walletId}`}
                        >
                          {fetchBalanceMutation.isPending ? "Fetching..." : "Fetch Balance"}
                        </Button>
                      )}
                    </div>
                  </div>

                  {wallet.accountType && (
                    <div>
                      <label className="text-xs font-mono text-muted-foreground">Account Type</label>
                      <p className="text-sm font-mono capitalize mt-1">{wallet.accountType}</p>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-mono text-muted-foreground">Created</label>
                    <p className="text-sm font-mono mt-1">
                      {new Date(wallet.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <Link href={`/wallets/${wallet.walletId}`}>
                    <Button variant="outline" className="w-full font-heading mt-4" data-testid={`button-view-details-${wallet.walletId}`}>
                      <Eye className="h-4 w-4 mr-2" />
                      View Details
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isDeleteOpen} onOpenChange={(open) => {
        setIsDeleteOpen(open);
        if (!open) {
          setSelectedWallet(null);
          setDeletePassword("");
        }
      }}>
        <DialogContent className="bg-black border-white/10" data-testid="dialog-delete-wallet">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl text-destructive">Delete Wallet</DialogTitle>
            <DialogDescription className="font-mono text-muted-foreground">
              This action cannot be undone. Please enter your password to confirm deletion.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Alert variant="destructive" data-testid="alert-delete-warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="font-mono text-sm">
                <strong>Warning:</strong> Make sure you have backed up your wallet's seed phrase. Once deleted, you cannot recover this wallet without it.
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label htmlFor="delete-password" className="font-mono">
                Password <span className="text-destructive">*</span>
              </Label>
              <Input
                id="delete-password"
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Enter your password"
                className="font-mono"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleConfirmDelete();
                }}
                data-testid="input-delete-password"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} className="font-heading" data-testid="button-cancel-delete">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={deleteWalletMutation.isPending}
              className="font-heading"
              data-testid="button-confirm-delete"
            >
              {deleteWalletMutation.isPending ? "Deleting..." : "Delete Wallet"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
