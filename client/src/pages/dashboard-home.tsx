import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, Send, FileCheck2, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function DashboardHome() {
  const { user } = useAuth();

  const stats = [
    { title: "Total Wallets", value: "0", icon: Wallet, color: "text-primary" },
    { title: "Total Balance", value: "$0.00", icon: TrendingUp, color: "text-chart-2" },
    { title: "Total Transfers", value: "0", icon: Send, color: "text-chart-3" },
    { title: "Active Proofs", value: "0", icon: FileCheck2, color: "text-chart-4" },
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
        {stats.map((stat) => (
          <Card key={stat.title} className="border-card-border hover-elevate">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="font-heading text-sm font-medium">
                {stat.title}
              </CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="font-heading text-2xl font-bold">{stat.value}</div>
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
            <div className="text-center py-8">
              <p className="font-mono text-muted-foreground">No recent activity</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
