import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Plus, Copy, Trash2, RefreshCw, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { type Wallet } from "@shared/schema";
import CreateWalletWizard from "@/components/wallet/create-wallet-wizard";

interface WalletWithBalance extends Wallet {
  balance?: number;
  balanceLoading?: boolean;
}

export default function WalletsPage() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<string | null>(null);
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
    mutationFn: async (walletId: string) => {
      const response = await apiRequest("DELETE", `/api/wallets/${walletId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      toast({
        title: "Wallet Deleted",
        description: "Wallet has been removed successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error Deleting Wallet",
        description: error.message || "Failed to delete wallet",
        variant: "destructive",
      });
    },
  });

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
        return `https://starkscan.co/contract/${address}`;
      case "ZEC":
        return `https://explorer.zcha.in/accounts/${address}`;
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

        <Button onClick={() => setIsCreateOpen(true)} className="font-heading" data-testid="button-add-wallet">
          <Plus className="mr-2 h-4 w-4" />
          Add Wallet
        </Button>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="bg-black border-white/10 max-w-2xl max-h-[90vh] overflow-y-auto">
            <CreateWalletWizard onClose={() => setIsCreateOpen(false)} />
          </DialogContent>
        </Dialog>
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
                      onClick={() => deleteWalletMutation.mutate(wallet.walletId)}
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
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
