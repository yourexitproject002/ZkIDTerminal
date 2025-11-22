import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Shield, CheckCircle2, Clock, XCircle, ShieldCheck, Link as LinkIcon, Eye } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ZkProof {
  id: number;
  userId: number;
  proofHash: string;
  proofType: string;
  chain: string;
  status: string;
  circuitMetadata: any;
  publicInputs: any;
  proofPoints: any;
  txHash: string | null;
  expiresAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export default function ProofsPage() {
  const { toast } = useToast();

  const { data: proofs = [], isLoading } = useQuery<ZkProof[]>({
    queryKey: ['/api/proofs'],
  });

  const verifyProofMutation = useMutation({
    mutationFn: async (proofHash: string) => {
      const res = await apiRequest('POST', `/api/proofs/${proofHash}/verify`);
      return await res.json();
    },
    onSuccess: (data, proofHash) => {
      queryClient.invalidateQueries({ queryKey: ['/api/proofs'] });
      toast({
        title: data.verified ? "Proof Verified" : "Verification Failed",
        description: data.verified 
          ? "Zero-knowledge proof successfully verified" 
          : "Proof verification failed - invalid signature",
      });
    },
    onError: () => {
      toast({
        title: "Verification Error",
        description: "Failed to verify proof",
        variant: "destructive",
      });
    },
  });

  const totalProofs = proofs.length;
  const verifiedCount = proofs.filter(p => p.status === 'verified').length;
  const pendingCount = proofs.filter(p => p.status === 'pending').length;
  const failedCount = proofs.filter(p => p.status === 'failed').length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'verified':
        return (
          <Badge className="bg-[#D2FD84]/20 text-[#D2FD84] border-[#D2FD84]/30" data-testid={`status-verified`}>
            <CheckCircle2 className="w-3 h-3 mr-1" />
            VERIFIED
          </Badge>
        );
      case 'pending':
        return (
          <Badge variant="outline" className="border-white/20 text-white/60" data-testid={`status-pending`}>
            <Clock className="w-3 h-3 mr-1" />
            PENDING
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="destructive" data-testid={`status-failed`}>
            <XCircle className="w-3 h-3 mr-1" />
            FAILED
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" data-testid={`status-${status}`}>
            {status.toUpperCase()}
          </Badge>
        );
    }
  };

  const getProofTypeLabel = (type: string) => {
    switch (type) {
      case 'identity_ownership':
        return 'Identity Ownership';
      case 'transaction':
        return 'Transaction';
      case 'cross_chain':
        return 'Cross-Chain';
      default:
        return type;
    }
  };

  const handleVerify = (proofHash: string) => {
    verifyProofMutation.mutate(proofHash);
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-white font-['Orbitron']" data-testid="heading-proofs">
          ZK PROOFS
        </h1>
        <p className="text-white/60 mt-2 font-['Share_Tech_Mono']">
          Zero-knowledge proof generation and verification dashboard
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-black/40 border-white/10" data-testid="card-total-proofs">
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-['Share_Tech_Mono'] text-white/80">
              Total Proofs
            </CardTitle>
            <Shield className="w-4 h-4 text-[#D2FD84]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white font-['Orbitron']" data-testid="text-total-proofs">
              {totalProofs}
            </div>
            <p className="text-xs text-white/50 mt-1 font-['Share_Tech_Mono']">
              Generated proofs
            </p>
          </CardContent>
        </Card>

        <Card className="bg-black/40 border-white/10" data-testid="card-verified-proofs">
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-['Share_Tech_Mono'] text-white/80">
              Verified
            </CardTitle>
            <CheckCircle2 className="w-4 h-4 text-[#D2FD84]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#D2FD84] font-['Orbitron']" data-testid="text-verified-count">
              {verifiedCount}
            </div>
            <p className="text-xs text-white/50 mt-1 font-['Share_Tech_Mono']">
              Successfully verified
            </p>
          </CardContent>
        </Card>

        <Card className="bg-black/40 border-white/10" data-testid="card-pending-proofs">
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-['Share_Tech_Mono'] text-white/80">
              Pending
            </CardTitle>
            <Clock className="w-4 h-4 text-white/40" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white/60 font-['Orbitron']" data-testid="text-pending-count">
              {pendingCount}
            </div>
            <p className="text-xs text-white/50 mt-1 font-['Share_Tech_Mono']">
              Awaiting verification
            </p>
          </CardContent>
        </Card>

        <Card className="bg-black/40 border-white/10" data-testid="card-failed-proofs">
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-['Share_Tech_Mono'] text-white/80">
              Failed
            </CardTitle>
            <XCircle className="w-4 h-4 text-red-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-400 font-['Orbitron']" data-testid="text-failed-count">
              {failedCount}
            </div>
            <p className="text-xs text-white/50 mt-1 font-['Share_Tech_Mono']">
              Verification failed
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-black/40 border-white/10" data-testid="card-proof-history">
        <CardHeader>
          <CardTitle className="text-white font-['Orbitron']">Proof History</CardTitle>
          <CardDescription className="font-['Share_Tech_Mono']">
            Complete verification log of all generated zero-knowledge proofs
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-2 border-[#D2FD84] border-t-transparent rounded-full animate-spin" />
                <p className="text-white/60 font-['Share_Tech_Mono'] text-sm">Loading proofs...</p>
              </div>
            </div>
          ) : proofs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ShieldCheck className="w-12 h-12 text-white/20 mb-4" />
              <p className="text-white/60 font-['Share_Tech_Mono'] mb-2">No proofs generated yet</p>
              <p className="text-white/40 font-['Share_Tech_Mono'] text-sm">
                Create transfers or verify identity to generate zero-knowledge proofs
              </p>
            </div>
          ) : (
            <div className="border border-white/10 rounded-md overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-white/5">
                    <TableHead className="text-white/80 font-['Share_Tech_Mono']">Proof Hash</TableHead>
                    <TableHead className="text-white/80 font-['Share_Tech_Mono']">Type</TableHead>
                    <TableHead className="text-white/80 font-['Share_Tech_Mono']">Chain</TableHead>
                    <TableHead className="text-white/80 font-['Share_Tech_Mono']">Status</TableHead>
                    <TableHead className="text-white/80 font-['Share_Tech_Mono']">Created</TableHead>
                    <TableHead className="text-white/80 font-['Share_Tech_Mono']">Expires</TableHead>
                    <TableHead className="text-white/80 font-['Share_Tech_Mono']">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {proofs.map((proof) => (
                    <TableRow 
                      key={proof.id} 
                      className="border-white/10 hover:bg-white/5"
                      data-testid={`row-proof-${proof.id}`}
                    >
                      <TableCell className="font-['Share_Tech_Mono'] text-white/90">
                        <div className="flex items-center gap-2">
                          <code className="text-xs bg-white/5 px-2 py-1 rounded" data-testid={`text-proof-hash-${proof.id}`}>
                            {proof.proofHash.substring(0, 12)}...
                          </code>
                        </div>
                      </TableCell>
                      <TableCell className="font-['Share_Tech_Mono'] text-white/80" data-testid={`text-proof-type-${proof.id}`}>
                        {getProofTypeLabel(proof.proofType)}
                      </TableCell>
                      <TableCell className="font-['Share_Tech_Mono']">
                        <Badge variant="outline" className="border-white/20" data-testid={`badge-chain-${proof.id}`}>
                          {proof.chain}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(proof.status)}
                      </TableCell>
                      <TableCell className="font-['Share_Tech_Mono'] text-white/60 text-sm" data-testid={`text-created-${proof.id}`}>
                        {format(new Date(proof.createdAt), 'MMM d, yyyy HH:mm')}
                      </TableCell>
                      <TableCell className="font-['Share_Tech_Mono'] text-white/60 text-sm" data-testid={`text-expires-${proof.id}`}>
                        {proof.expiresAt 
                          ? format(new Date(proof.expiresAt), 'MMM d, yyyy')
                          : '—'
                        }
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-white/60 hover:text-white"
                            asChild
                            data-testid={`button-view-details-${proof.id}`}
                          >
                            <Link href={`/proofs/${proof.proofHash}`}>
                              <Eye className="w-3 h-3 mr-1" />
                              Details
                            </Link>
                          </Button>
                          {proof.status === 'pending' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-[#D2FD84]/30 text-[#D2FD84] hover:bg-[#D2FD84]/10"
                              onClick={() => handleVerify(proof.proofHash)}
                              disabled={verifyProofMutation.isPending}
                              data-testid={`button-verify-${proof.id}`}
                            >
                              <ShieldCheck className="w-3 h-3 mr-1" />
                              Verify
                            </Button>
                          )}
                          {proof.txHash && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-white/60 hover:text-white"
                              asChild
                              data-testid={`button-view-tx-${proof.id}`}
                            >
                              <a 
                                href={`https://solscan.io/tx/${proof.txHash}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <LinkIcon className="w-3 h-3" />
                              </a>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
