import { useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Shield, Download, Share2, ExternalLink, Copy, Check, Clock, CheckCircle2, XCircle, Loader2, AlertCircle } from "lucide-react";
import { type ZkProof } from "@shared/schema";
import { format } from "date-fns";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

export default function ProofDetailsPage() {
  const [, params] = useRoute("/proofs/:proofHash");
  const proofHash = params?.proofHash;
  const [copied, setCopied] = useState(false);
  const [shareUrlCopied, setShareUrlCopied] = useState(false);
  const { toast } = useToast();

  const { data: proof, isLoading, error } = useQuery<ZkProof>({
    queryKey: ["/api/proofs", proofHash],
    queryFn: async () => {
      const res = await fetch(`/api/proofs/${proofHash}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch proof");
      return res.json();
    },
    enabled: !!proofHash,
  });

  const getStatusBadge = (status: string) => {
    const config = {
      pending: { variant: "secondary" as const, icon: Clock, label: "PENDING" },
      confirmed: { variant: "default" as const, icon: CheckCircle2, label: "CONFIRMED" },
      verified: { variant: "default" as const, icon: Shield, label: "VERIFIED" },
      failed: { variant: "destructive" as const, icon: XCircle, label: "FAILED" },
    };
    const { variant, icon: Icon, label } = config[status as keyof typeof config] || config.pending;
    return (
      <Badge variant={variant} className="font-mono" data-testid={`badge-status-${status}`}>
        <Icon className="h-3 w-3 mr-1" />
        {label}
      </Badge>
    );
  };

  const getProofTypeBadge = (type: string) => {
    const config = {
      identity_ownership: { label: "Identity Ownership", color: "bg-primary/10 text-primary border-primary/20" },
      transaction: { label: "Transaction", color: "bg-primary/10 text-primary border-primary/20" },
      cross_chain: { label: "Cross-Chain", color: "bg-primary/10 text-primary border-primary/20" },
    };
    const { label, color } = config[type as keyof typeof config] || { label: type, color: "bg-primary/10 text-primary border-primary/20" };
    return (
      <Badge variant="outline" className={`font-mono ${color}`} data-testid={`badge-type-${type}`}>
        {label}
      </Badge>
    );
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copied!",
      description: `${label} copied to clipboard`,
    });
  };

  const shareProof = () => {
    const shareUrl = `${window.location.origin}/proofs/${proofHash}`;
    navigator.clipboard.writeText(shareUrl);
    setShareUrlCopied(true);
    setTimeout(() => setShareUrlCopied(false), 2000);
    toast({
      title: "Link Copied!",
      description: "Proof share link copied to clipboard",
    });
  };

  const downloadJSON = () => {
    if (!proof) return;

    const jsonData = {
      proofHash: proof.proofHash,
      proofType: proof.proofType,
      chain: proof.chain,
      status: proof.status,
      circuitMetadata: proof.circuitMetadata,
      publicInputs: proof.publicInputs,
      proofPoints: proof.proofPoints,
      txHash: proof.txHash,
      createdAt: proof.createdAt,
      verifiedAt: proof.verifiedAt,
      expiresAt: proof.expiresAt,
    };

    const blob = new Blob([JSON.stringify(jsonData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zkproof-${proof.proofHash.slice(0, 16)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: "Download Started",
      description: "Proof JSON file downloaded",
    });
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 max-w-5xl">
        <div className="text-center py-20">
          <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary mb-4" />
          <p className="font-mono text-muted-foreground">Loading proof details...</p>
        </div>
      </div>
    );
  }

  if (error || !proof) {
    return (
      <div className="container mx-auto p-6 max-w-5xl">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="font-mono">
            Failed to load proof details. The proof may not exist or you don't have permission to view it.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const circuitData = proof.circuitMetadata as any;
  const publicInputsData = proof.publicInputs as any;
  const proofPointsData = proof.proofPoints as any;

  return (
    <div className="container mx-auto p-6 max-w-5xl space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-heading">Zero-Knowledge Proof</h1>
          </div>
          <p className="font-mono text-muted-foreground">
            Cryptographic proof details and verification data
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={downloadJSON}
            variant="outline"
            size="sm"
            data-testid="button-download-json"
          >
            <Download className="h-4 w-4 mr-2" />
            Download JSON
          </Button>
          <Button
            onClick={shareProof}
            variant="outline"
            size="sm"
            data-testid="button-share-proof"
          >
            {shareUrlCopied ? <Check className="h-4 w-4 mr-2" /> : <Share2 className="h-4 w-4 mr-2" />}
            {shareUrlCopied ? "Link Copied" : "Share Link"}
          </Button>
        </div>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Proof Overview</CardTitle>
          <CardDescription className="font-mono">
            Basic proof information and status
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground">PROOF HASH</label>
              <div className="flex items-center gap-2 p-3 rounded-md border border-card-border bg-card">
                <code className="flex-1 font-mono text-sm break-all" data-testid="text-proof-hash">
                  {proof.proofHash}
                </code>
                <button
                  onClick={() => copyToClipboard(proof.proofHash, "Proof hash")}
                  className="text-muted-foreground hover:text-foreground"
                  data-testid="button-copy-hash"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground">PROOF TYPE</label>
              <div className="flex items-center h-full">
                {getProofTypeBadge(proof.proofType)}
              </div>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground">STATUS</label>
              <div className="flex items-center">
                {getStatusBadge(proof.status)}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground">BLOCKCHAIN</label>
              <p className="font-mono font-bold" data-testid="text-chain">{proof.chain}</p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground">CREATED</label>
              <p className="font-mono text-sm" data-testid="text-created-at">
                {format(new Date(proof.createdAt), "MMM dd, yyyy HH:mm:ss")}
              </p>
            </div>
          </div>

          {proof.verifiedAt && (
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground">VERIFIED AT</label>
              <p className="font-mono text-sm text-primary" data-testid="text-verified-at">
                {format(new Date(proof.verifiedAt), "MMM dd, yyyy HH:mm:ss")}
              </p>
            </div>
          )}

          {proof.expiresAt && (
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground">EXPIRES AT</label>
              <p className="font-mono text-sm text-muted-foreground" data-testid="text-expires-at">
                {format(new Date(proof.expiresAt), "MMM dd, yyyy HH:mm:ss")}
              </p>
            </div>
          )}

          {proof.txHash && (
            <div className="space-y-2">
              <label className="text-xs font-mono text-muted-foreground">TRANSACTION HASH</label>
              <div className="flex items-center gap-2 p-3 rounded-md border border-card-border bg-card">
                <code className="flex-1 font-mono text-sm break-all" data-testid="text-tx-hash">
                  {proof.txHash}
                </code>
                <a
                  href={`https://solscan.io/tx/${proof.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex items-center gap-1"
                  data-testid="link-explorer"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {circuitData && (
        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-heading">Circuit Metadata</CardTitle>
            <CardDescription className="font-mono">
              Zero-knowledge circuit configuration and proving system
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {circuitData.provingSystem && (
                <div className="space-y-2">
                  <label className="text-xs font-mono text-muted-foreground">PROVING SYSTEM</label>
                  <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 font-mono">
                    {circuitData.provingSystem}
                  </Badge>
                </div>
              )}

              {circuitData.curve && (
                <div className="space-y-2">
                  <label className="text-xs font-mono text-muted-foreground">ELLIPTIC CURVE</label>
                  <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 font-mono">
                    {circuitData.curve}
                  </Badge>
                </div>
              )}
            </div>

            {circuitData.circuitId && (
              <div className="space-y-2">
                <label className="text-xs font-mono text-muted-foreground">CIRCUIT ID</label>
                <code className="block p-3 rounded-md border border-card-border bg-card font-mono text-sm">
                  {circuitData.circuitId}
                </code>
              </div>
            )}

            {(circuitData.constraints || circuitData.publicSignals || circuitData.privateSignals) && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {circuitData.constraints && (
                  <div className="space-y-2">
                    <label className="text-xs font-mono text-muted-foreground">CONSTRAINTS</label>
                    <p className="font-mono font-bold text-primary">{circuitData.constraints}</p>
                  </div>
                )}
                {circuitData.publicSignals && (
                  <div className="space-y-2">
                    <label className="text-xs font-mono text-muted-foreground">PUBLIC SIGNALS</label>
                    <p className="font-mono font-bold text-primary">{circuitData.publicSignals}</p>
                  </div>
                )}
                {circuitData.privateSignals && (
                  <div className="space-y-2">
                    <label className="text-xs font-mono text-muted-foreground">PRIVATE SIGNALS</label>
                    <p className="font-mono font-bold text-primary">{circuitData.privateSignals}</p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {publicInputsData && Object.keys(publicInputsData).length > 0 && (
        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-heading">Public Inputs</CardTitle>
            <CardDescription className="font-mono">
              Public parameters visible on-chain for verification
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="p-4 rounded-md border border-card-border bg-card font-mono text-xs overflow-x-auto" data-testid="text-public-inputs">
              {JSON.stringify(publicInputsData, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}

      {proofPointsData && Object.keys(proofPointsData).length > 0 && (
        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-heading">Proof Points</CardTitle>
            <CardDescription className="font-mono">
              Cryptographic proof data points for verification
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="p-4 rounded-md border border-card-border bg-card font-mono text-xs overflow-x-auto max-h-96" data-testid="text-proof-points">
              {JSON.stringify(proofPointsData, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
