import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Copy, CheckCircle2 } from "lucide-react";
import { formatTimestamp, copyToClipboard } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export default function IdentityPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const handleCopy = async (text: string) => {
    const success = await copyToClipboard(text);
    if (success) {
      toast({
        title: "Copied",
        description: "Copied to clipboard",
      });
    }
  };

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="font-heading font-black text-4xl text-primary mb-2">
          Identity & Authentication
        </h1>
        <p className="font-mono text-muted-foreground">
          Zero-knowledge identity management
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-card-border border-primary/20">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="font-heading">zkID Profile</CardTitle>
              <Badge className="bg-primary/10 text-primary border-primary/20">
                <CheckCircle2 className="mr-1 h-3 w-3" />
                Verified
              </Badge>
            </div>
            <CardDescription className="font-mono">
              Your zero-knowledge identity
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-mono text-muted-foreground mb-1">zkID</p>
              <div className="flex items-center gap-2">
                <p className="font-mono text-sm flex-1 truncate" data-testid="text-full-zkid">
                  {user?.zkId}
                </p>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => handleCopy(user?.zkId || "")}
                  data-testid="button-copy-zkid"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div>
              <p className="text-sm font-mono text-muted-foreground mb-1">Username</p>
              <p className="font-mono text-sm" data-testid="text-username">{user?.username}</p>
            </div>

            <div>
              <p className="text-sm font-mono text-muted-foreground mb-1">Created</p>
              <p className="font-mono text-sm">{user?.createdAt ? formatTimestamp(user.createdAt) : "N/A"}</p>
            </div>

            <div>
              <p className="text-sm font-mono text-muted-foreground mb-1">Last Login</p>
              <p className="font-mono text-sm">{user?.lastLogin ? formatTimestamp(user.lastLogin) : "N/A"}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-heading">Security Settings</CardTitle>
            <CardDescription className="font-mono">
              Manage account security
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button variant="outline" className="w-full font-heading" disabled>
              Change Password
            </Button>
            <Button variant="outline" className="w-full font-heading" disabled>
              Export Ed25519 Keypair
            </Button>
            <Button variant="outline" className="w-full font-heading" disabled>
              Enable 2FA
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Activity Log</CardTitle>
          <CardDescription className="font-mono">
            Recent account activity
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <p className="font-mono text-muted-foreground">No recent activity</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
