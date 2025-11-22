import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, Send, FileCheck2, TrendingUp, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

type DashboardStats = {
  totalWallets: number;
  totalBalance: string;
  totalTransfers: number;
  activeProofs: number;
  recentActivity: Array<{
    type: 'transfer' | 'proof';
    id: string;
    description: string;
    createdAt: string;
    amount?: string;
    chain?: string;
    status?: string;
    verified?: boolean;
  }>;
};

export default function DashboardHome() {
  const { user } = useAuth();

  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ['/api/dashboard/stats'],
    refetchInterval: 30000,
  });

  const statCards = [
    { title: "Total Wallets", value: stats?.totalWallets ?? 0, icon: Wallet, color: "text-primary" },
    { title: "Total Balance", value: stats?.totalBalance ?? "$0.00", icon: TrendingUp, color: "text-chart-2" },
    { title: "Total Transfers", value: stats?.totalTransfers ?? 0, icon: Send, color: "text-chart-3" },
    { title: "Active Proofs", value: stats?.activeProofs ?? 0, icon: FileCheck2, color: "text-chart-4" },
  ];

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="font-heading font-black text-4xl text-primary mb-2">
          Dashboard
        </h1>
        <p className="font-mono text-muted-foreground">
          Welcome back, {user?.username}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => (
          <Card key={stat.title} className="border-card-border hover-elevate" data-testid={`card-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="font-heading text-sm font-medium">
                {stat.title}
              </CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="font-heading text-2xl font-bold text-muted-foreground animate-pulse">-</div>
              ) : (
                <div className="font-heading text-2xl font-bold" data-testid={`value-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
                  {stat.value}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-heading">Quick Actions</CardTitle>
            <CardDescription className="font-mono">
              Get started with ZKEncrypt AI
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link href="/wallets">
              <Button className="w-full font-heading" data-testid="button-create-wallet">
                Create Wallet
              </Button>
            </Link>
            <Link href="/transfers">
              <Button variant="outline" className="w-full font-heading" data-testid="button-send-transfer">
                Send Transfer
              </Button>
            </Link>
            <Link href="/oracles">
              <Button variant="outline" className="w-full font-heading" data-testid="button-query-oracle">
                Query Oracle
              </Button>
            </Link>
            <Link href="/datasets">
              <Button variant="outline" className="w-full font-heading" data-testid="button-upload-dataset">
                Upload Dataset
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-heading">Recent Activity</CardTitle>
            <CardDescription className="font-mono">
              Your latest actions
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-md bg-card/50 animate-pulse">
                    <div className="h-8 w-8 rounded-full bg-muted"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-3/4 bg-muted rounded"></div>
                      <div className="h-2 w-1/2 bg-muted rounded"></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : stats?.recentActivity && stats.recentActivity.length > 0 ? (
              <div className="space-y-3" data-testid="recent-activity-list">
                {stats.recentActivity.map((activity) => (
                  <div 
                    key={activity.id} 
                    className="flex items-start gap-3 p-3 rounded-md hover-elevate border border-border"
                    data-testid={`activity-${activity.type}-${activity.id}`}
                  >
                    <div className="mt-1">
                      {activity.type === 'transfer' ? (
                        <Send className="h-4 w-4 text-primary" />
                      ) : (
                        <FileCheck2 className="h-4 w-4 text-primary" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-mono text-sm text-foreground truncate">
                        {activity.description}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        <span className="font-mono text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                        </span>
                        {activity.status && (
                          <Badge 
                            variant={activity.status === 'confirmed' ? 'default' : 'secondary'}
                            className="text-xs"
                          >
                            {activity.status}
                          </Badge>
                        )}
                        {activity.verified !== undefined && (
                          <Badge 
                            variant={activity.verified ? 'default' : 'secondary'}
                            className="text-xs"
                          >
                            {activity.verified ? 'verified' : 'pending'}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="font-mono text-muted-foreground">No recent activity</p>
                <p className="font-mono text-xs text-muted-foreground mt-2">
                  Create a wallet or transfer to get started
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
