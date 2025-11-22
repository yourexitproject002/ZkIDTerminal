import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Shield, Zap, Send, Loader2, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { type Wallet, type Transfer } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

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
  const { toast } = useToast();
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
    createTransferMutation.mutate({ ...data, mode: selectedMode });
  };

  const currentMode = transferModes.find(m => m.value === selectedMode)!;

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      pending: "secondary",
      confirmed: "default",
      failed: "destructive",
    };
    return <Badge variant={variants[status] || "secondary"} data-testid={`badge-status-${status}`}>{status}</Badge>;
  };

  const getModeBadge = (mode: string) => {
    const colors: Record<string, string> = {
      STANDARD: "bg-blue-500/10 text-blue-500 border-blue-500/20",
      "ZK-COMPRESSED": "bg-purple-500/10 text-purple-500 border-purple-500/20",
      CONFIDENTIAL: "bg-primary/10 text-primary border-primary/20",
    };
    return (
      <Badge 
        variant="outline" 
        className={colors[mode]}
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
                      disabled={createTransferMutation.isPending}
                      data-testid="button-submit-transfer"
                    >
                      {createTransferMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Processing Transfer...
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
          <CardTitle className="font-heading">Transfer History</CardTitle>
          <CardDescription className="font-mono">
            All your blockchain transactions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {transfersLoading ? (
            <div className="text-center py-12">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary mb-2" />
              <p className="font-mono text-muted-foreground">Loading transfers...</p>
            </div>
          ) : transfers && transfers.length > 0 ? (
            <div className="space-y-4">
              {transfers.map((transfer) => (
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
                        <span className="text-primary">🔒 Encrypted</span>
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
