import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Shield, Zap, Send, Loader2, ExternalLink, AlertCircle, Sparkles, Search, Download, Filter, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { type Wallet, type Transfer } from "@shared/schema";
import { formatDistanceToNow, format } from "date-fns";

const transferFormSchema = z.object({
  walletId: z.string().min(1, "Please select a wallet"),
  mode: z.enum(["STANDARD", "ZK-COMPRESSED", "CONFIDENTIAL"]),
  toAddress: z.string().min(10, "Invalid recipient address"),
  amount: z.string().refine(val => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
    message: "Amount must be greater than 0"
  }),
  memo: z.string().optional(),
  password: z.string().min(12, "Password must be at least 12 characters"),
});

type TransferFormData = z.infer<typeof transferFormSchema>;

const transferModes = [
  {
    value: "STANDARD" as const,
    label: "STANDARD",
    description: "Normal blockchain transfer with standard privacy and cost",
    icon: Send,
    privacy: 2,
    cost: "Standard",
    features: ["Fast confirmation", "Low gas fees", "Public amounts"],
  },
  {
    value: "ZK-COMPRESSED" as const,
    label: "ZK-COMPRESSED",
    description: "98% cost reduction via Light Protocol compression",
    icon: Zap,
    privacy: 3,
    cost: "98% Less",
    features: ["Ultra-low fees", "State compression", "Public amounts"],
  },
  {
    value: "CONFIDENTIAL" as const,
    label: "CONFIDENTIAL",
    description: "Full privacy with FHE encrypted amounts and ZK proofs",
    icon: Shield,
    privacy: 5,
    cost: "Premium",
    features: ["Encrypted amounts", "ZK proofs", "Maximum privacy"],
  },
];

export default function TransfersPage() {
  const [selectedMode, setSelectedMode] = useState<"STANDARD" | "ZK-COMPRESSED" | "CONFIDENTIAL">("STANDARD");
  const [setupMintDialogOpen, setSetupMintDialogOpen] = useState(false);
  const [mintPassword, setMintPassword] = useState("");
  const [mintRefreshPending, setMintRefreshPending] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const { toast} = useToast();
  const queryClient = useQueryClient();

  const form = useForm<TransferFormData>({
    resolver: zodResolver(transferFormSchema),
    defaultValues: {
      walletId: "",
      mode: "STANDARD",
      toAddress: "",
      amount: "",
      memo: "",
      password: "",
    },
  });

  const { data: wallets, isLoading: walletsLoading } = useQuery<Wallet[]>({
    queryKey: ["/api/wallets"],
  });

  const { data: transfers, isLoading: transfersLoading } = useQuery<Transfer[]>({
    queryKey: ["/api/transfers"],
  });

  const selectedWallet = wallets?.find(w => w.walletId === form.watch("walletId"));
  const needsCompressedMint = selectedMode === "ZK-COMPRESSED" && 
                               selectedWallet && 
                               selectedWallet.chain === "SOL" && 
                               !selectedWallet.compressedMint;

  const createCompressedMintMutation = useMutation({
    mutationFn: async ({ walletId, password }: { walletId: string; password: string }) => {
      setMintRefreshPending(true);
      const response = await apiRequest("POST", `/api/wallets/${walletId}/compressed-mint`, { password });
      return response.json();
    },
    onSuccess: async (data, variables) => {
      // Keep refreshing flag true until we confirm compressedMint exists
      let retries = 0;
      const maxRetries = 3;
      
      while (retries < maxRetries) {
        try {
          // Fetch fresh wallet data with explicit queryFn
          const freshWallets = await queryClient.fetchQuery<Wallet[]>({ 
            queryKey: ["/api/wallets"],
            queryFn: async () => {
              const response = await fetch("/api/wallets", {
                credentials: "include",
              });
              if (!response.ok) {
                throw new Error("Failed to fetch wallets");
              }
              return response.json();
            },
          });
          
          // Find the updated wallet from fresh data
          const freshWallet = freshWallets.find(w => w.walletId === variables.walletId);
          
          if (freshWallet?.compressedMint) {
            // Only clear mintRefreshPending after confirming compressedMint exists
            setMintRefreshPending(false);
            setSetupMintDialogOpen(false);
            setMintPassword("");
            toast({
              title: "Compressed Mint Created",
              description: "You can now use ZK-COMPRESSED transfers for 98% cost reduction!",
            });
            return; // Exit successfully
          } else if (retries < maxRetries - 1) {
            // Retry after a short delay
            await new Promise(resolve => setTimeout(resolve, 500));
            retries++;
          } else {
            // Final retry failed - clear flag and show error
            setMintRefreshPending(false);
            console.error("Compressed mint created but not found in refreshed wallet data after retries");
            toast({
              title: "Mint Created - Verification Failed",
              description: "Compressed mint was created but couldn't be verified. Please refresh the page to continue.",
              variant: "destructive",
            });
            return;
          }
        } catch (error) {
          setMintRefreshPending(false);
          console.error("Error refreshing wallet data:", error);
          toast({
            title: "Refresh Failed",
            description: "Compressed mint created but failed to refresh wallet data. Please refresh the page.",
            variant: "destructive",
          });
          return;
        }
      }
    },
    onError: (error: any) => {
      setMintRefreshPending(false);
      toast({
        title: "Failed to Create Mint",
        description: error.message || "Failed to create compressed mint",
        variant: "destructive",
      });
    },
  });

  const createTransferMutation = useMutation({
    mutationFn: async (data: TransferFormData) => {
      const response = await apiRequest("POST", "/api/transfers", data);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/transfers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      form.reset();
      toast({
        title: "Transfer Initiated",
        description: data.txHash 
          ? `Transaction hash: ${data.txHash.slice(0, 8)}...${data.txHash.slice(-8)}`
          : "Transfer submitted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Transfer Failed",
        description: error.message || "Failed to create transfer",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: TransferFormData) => {
    // Block submission if compressed mint setup is required OR if mint refresh is pending
    if (needsCompressedMint || mintRefreshPending) {
      if (needsCompressedMint && !mintRefreshPending) {
        toast({
          title: "Setup Required",
          description: "Please create a compressed mint for this wallet before using ZK-COMPRESSED mode.",
          variant: "destructive",
        });
      }
      return;
    }
    createTransferMutation.mutate({ ...data, mode: selectedMode });
  };

  const currentMode = transferModes.find(m => m.value === selectedMode)!;

  const filteredTransfers = useMemo(() => {
    if (!transfers) return [];
    
    return transfers.filter((transfer) => {
      const fromAddr = transfer.fromAddress || "";
      const toAddr = transfer.toAddress || "";
      const txHash = transfer.txHash || "";
      
      const matchesSearch = !searchQuery || 
        toAddr.toLowerCase().includes(searchQuery.toLowerCase()) ||
        fromAddr.toLowerCase().includes(searchQuery.toLowerCase()) ||
        txHash.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesMode = filterMode === "all" || transfer.mode === filterMode;
      const matchesStatus = filterStatus === "all" || transfer.status === filterStatus;
      
      return matchesSearch && matchesMode && matchesStatus;
    });
  }, [transfers, searchQuery, filterMode, filterStatus]);

  const exportToCSV = () => {
    if (!filteredTransfers || filteredTransfers.length === 0) {
      toast({
        title: "No Data to Export",
        description: "There are no transfers to export.",
        variant: "destructive",
      });
      return;
    }

    const headers = ["Date", "From", "To", "Amount", "Mode", "Status", "Chain", "TxHash", "Gas Used"];
    const rows = filteredTransfers.map(t => [
      format(new Date(t.createdAt), "yyyy-MM-dd HH:mm:ss"),
      t.fromAddress || "",
      t.toAddress || "",
      t.mode === "CONFIDENTIAL" ? "ENCRYPTED" : (t.amount || ""),
      t.mode,
      t.status,
      t.chain,
      t.txHash || "",
      t.gasUsed || ""
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zkencrypt-transfers-${format(new Date(), "yyyy-MM-dd")}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: "Export Successful",
      description: `Exported ${filteredTransfers.length} transfer(s) to CSV`,
    });
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      pending: "secondary",
      confirmed: "default",
      failed: "destructive",
    };
    return <Badge variant={variants[status] || "secondary"} data-testid={`badge-status-${status}`}>{status}</Badge>;
  };

  const getModeBadge = (mode: string) => {
    return (
      <Badge 
        variant="outline" 
        className="bg-primary/10 text-primary border-primary/20"
        data-testid={`badge-mode-${mode.toLowerCase()}`}
      >
        {mode}
      </Badge>
    );
  };

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="font-heading font-black text-4xl text-primary mb-2">
          Transfers
        </h1>
        <p className="font-mono text-muted-foreground">
          Privacy-preserving blockchain transfers with 3 security modes
        </p>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">New Transfer</CardTitle>
          <CardDescription className="font-mono">
            Send crypto with customizable privacy and cost settings
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={selectedMode} onValueChange={(v) => setSelectedMode(v as any)}>
            <TabsList className="grid w-full grid-cols-3 mb-6" data-testid="tabs-transfer-modes">
              {transferModes.map((mode) => (
                <TabsTrigger 
                  key={mode.value} 
                  value={mode.value}
                  data-testid={`tab-mode-${mode.value.toLowerCase()}`}
                  className="font-mono"
                >
                  <mode.icon className="h-4 w-4 mr-2" />
                  {mode.label}
                </TabsTrigger>
              ))}
            </TabsList>

            {transferModes.map((mode) => (
              <TabsContent key={mode.value} value={mode.value} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div className="space-y-1">
                    <p className="text-sm font-mono text-muted-foreground">Privacy Level</p>
                    <div className="flex gap-1">
                      {[...Array(5)].map((_, i) => (
                        <div
                          key={i}
                          className={`h-2 w-2 rounded-full ${
                            i < mode.privacy ? "bg-primary" : "bg-border"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-mono text-muted-foreground">Cost</p>
                    <p className="text-sm font-heading font-bold">{mode.cost}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-mono text-muted-foreground">Features</p>
                    <ul className="text-xs font-mono space-y-0.5">
                      {mode.features.map((feature, i) => (
                        <li key={i} className="text-muted-foreground">• {feature}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="walletId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="font-mono">From Wallet</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-wallet">
                                <SelectValue placeholder="Select wallet" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {walletsLoading ? (
                                <SelectItem value="loading" disabled>Loading wallets...</SelectItem>
                              ) : wallets && wallets.length > 0 ? (
                                wallets.map((wallet) => (
                                  <SelectItem 
                                    key={wallet.walletId} 
                                    value={wallet.walletId}
                                    data-testid={`option-wallet-${wallet.chain.toLowerCase()}`}
                                  >
                                    <span className="font-mono">
                                      {wallet.chain} - {wallet.address.slice(0, 8)}...{wallet.address.slice(-6)}
                                    </span>
                                  </SelectItem>
                                ))
                              ) : (
                                <SelectItem value="none" disabled>No wallets found</SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                          <FormDescription className="font-mono text-xs">
                            Select the wallet to send from
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {needsCompressedMint && (
                      <Alert className="border-primary/20 bg-primary/5" data-testid="alert-compressed-mint-setup">
                        <Sparkles className="h-4 w-4 text-primary" />
                        <AlertTitle className="font-heading">Setup Required: Compressed Mint</AlertTitle>
                        <AlertDescription className="font-mono text-sm space-y-2">
                          <p>
                            This wallet needs a Light Protocol compressed token mint to enable ZK-COMPRESSED transfers.
                            This one-time setup unlocks 98% cost reduction for all future transfers.
                          </p>
                          <Dialog open={setupMintDialogOpen} onOpenChange={setSetupMintDialogOpen}>
                            <DialogTrigger asChild>
                              <Button 
                                variant="default" 
                                size="sm" 
                                className="mt-2"
                                data-testid="button-setup-compressed-mint"
                              >
                                <Sparkles className="h-4 w-4 mr-2" />
                                Setup Compressed Mint
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="font-mono">
                              <DialogHeader>
                                <DialogTitle className="font-heading">Create Compressed Mint</DialogTitle>
                                <DialogDescription>
                                  Enter your password to create a Light Protocol compressed token mint for this wallet.
                                  This enables ZK-COMPRESSED transfers with 98% cost reduction.
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4">
                                <div>
                                  <label className="text-sm font-medium">Password</label>
                                  <Input
                                    type="password"
                                    value={mintPassword}
                                    onChange={(e) => setMintPassword(e.target.value)}
                                    placeholder="Enter your wallet password"
                                    className="mt-1"
                                    data-testid="input-mint-password"
                                  />
                                </div>
                              </div>
                              <DialogFooter>
                                <Button 
                                  variant="outline" 
                                  onClick={() => {
                                    setSetupMintDialogOpen(false);
                                    setMintPassword("");
                                  }}
                                  data-testid="button-cancel-mint"
                                >
                                  Cancel
                                </Button>
                                <Button 
                                  onClick={() => {
                                    if (!selectedWallet) return;
                                    createCompressedMintMutation.mutate({
                                      walletId: selectedWallet.walletId,
                                      password: mintPassword,
                                    });
                                  }}
                                  disabled={!mintPassword || createCompressedMintMutation.isPending}
                                  data-testid="button-confirm-mint"
                                >
                                  {createCompressedMintMutation.isPending ? (
                                    <>
                                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                      Creating Mint...
                                    </>
                                  ) : (
                                    <>
                                      <Sparkles className="h-4 w-4 mr-2" />
                                      Create Mint
                                    </>
                                  )}
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        </AlertDescription>
                      </Alert>
                    )}

                    <FormField
                      control={form.control}
                      name="toAddress"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="font-mono">Recipient Address</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              placeholder="Enter recipient address"
                              className="font-mono"
                              data-testid="input-to-address"
                            />
                          </FormControl>
                          <FormDescription className="font-mono text-xs">
                            The blockchain address to send tokens to
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="amount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="font-mono">
                            Amount {mode.value === "CONFIDENTIAL" && <span className="text-primary">(will be encrypted)</span>}
                          </FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              type="number"
                              step="0.0001"
                              placeholder="0.0000"
                              className="font-mono"
                              data-testid="input-amount"
                            />
                          </FormControl>
                          <FormDescription className="font-mono text-xs">
                            {mode.value === "CONFIDENTIAL" 
                              ? "Amount will be encrypted using FHE - invisible on blockchain"
                              : "Amount will be visible on blockchain"}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="memo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="font-mono">Memo (Optional)</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              placeholder="Add a note"
                              className="font-mono"
                              data-testid="input-memo"
                            />
                          </FormControl>
                          <FormDescription className="font-mono text-xs">
                            Optional message attached to transfer
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="font-mono">Password</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              type="password"
                              placeholder="Enter your password"
                              className="font-mono"
                              data-testid="input-password"
                            />
                          </FormControl>
                          <FormDescription className="font-mono text-xs">
                            Required to sign the transaction
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button 
                      type="submit" 
                      className="w-full font-heading"
                      disabled={createTransferMutation.isPending || needsCompressedMint || mintRefreshPending}
                      data-testid="button-submit-transfer"
                    >
                      {createTransferMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Processing Transfer...
                        </>
                      ) : needsCompressedMint ? (
                        <>
                          <AlertCircle className="mr-2 h-4 w-4" />
                          Setup Compressed Mint First
                        </>
                      ) : (
                        <>
                          <Send className="mr-2 h-4 w-4" />
                          Send Transfer
                        </>
                      )}
                    </Button>
                  </form>
                </Form>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      <Card className="border-card-border">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <CardTitle className="font-heading">Transfer History</CardTitle>
              <CardDescription className="font-mono">
                All your blockchain transactions
              </CardDescription>
            </div>
            <Button
              onClick={exportToCSV}
              variant="outline"
              size="sm"
              disabled={filteredTransfers.length === 0}
              data-testid="button-export-csv"
            >
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by address or txHash..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 font-mono"
                data-testid="input-search-transfers"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  data-testid="button-clear-search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Select value={filterMode} onValueChange={setFilterMode}>
              <SelectTrigger className="w-full sm:w-48" data-testid="select-filter-mode">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modes</SelectItem>
                <SelectItem value="STANDARD">STANDARD</SelectItem>
                <SelectItem value="ZK-COMPRESSED">ZK-COMPRESSED</SelectItem>
                <SelectItem value="CONFIDENTIAL">CONFIDENTIAL</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-full sm:w-40" data-testid="select-filter-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="confirmed">Confirmed</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {transfersLoading ? (
            <div className="text-center py-12">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary mb-2" />
              <p className="font-mono text-muted-foreground">Loading transfers...</p>
            </div>
          ) : filteredTransfers.length > 0 ? (
            <div className="space-y-4">
              {filteredTransfers.map((transfer) => (
                <div 
                  key={transfer.id} 
                  className="flex items-center justify-between p-4 rounded-md border border-card-border hover-elevate"
                  data-testid={`transfer-item-${transfer.id}`}
                >
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm" data-testid={`text-transfer-to-${transfer.id}`}>
                        To: {transfer.toAddress.slice(0, 12)}...{transfer.toAddress.slice(-8)}
                      </span>
                      {getModeBadge(transfer.mode)}
                      {getStatusBadge(transfer.status)}
                    </div>
                    <div className="flex items-center gap-4 text-xs font-mono text-muted-foreground">
                      <span data-testid={`text-transfer-chain-${transfer.id}`}>{transfer.chain}</span>
                      <span data-testid={`text-transfer-time-${transfer.id}`}>
                        {formatDistanceToNow(new Date(transfer.createdAt), { addSuffix: true })}
                      </span>
                      {transfer.txHash && (
                        <a 
                          href={`https://solscan.io/tx/${transfer.txHash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-primary hover:underline"
                          data-testid={`link-explorer-${transfer.id}`}
                        >
                          Explorer <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-heading font-bold" data-testid={`text-transfer-amount-${transfer.id}`}>
                      {transfer.mode === "CONFIDENTIAL" ? (
                        <span className="text-primary flex items-center gap-1">
                          <Shield className="h-4 w-4" />
                          Encrypted
                        </span>
                      ) : (
                        `${transfer.amount} ${transfer.chain}`
                      )}
                    </p>
                    {transfer.gasUsed && (
                      <p className="text-xs font-mono text-muted-foreground">
                        Gas: {transfer.gasUsed}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : transfers && transfers.length > 0 ? (
            <div className="text-center py-12">
              <Filter className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
              <p className="font-mono text-muted-foreground">No transfers match your filters</p>
              <p className="font-mono text-xs text-muted-foreground mt-1">
                Try adjusting your search or filter criteria
              </p>
            </div>
          ) : (
            <div className="text-center py-12">
              <Send className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
              <p className="font-mono text-muted-foreground">No transfers yet</p>
              <p className="font-mono text-xs text-muted-foreground mt-1">
                Create your first transfer above
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
