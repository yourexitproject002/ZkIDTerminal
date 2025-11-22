import {
  Home,
  Shield,
  Wallet,
  Send,
  FileCheck2,
  Repeat2,
  Brain,
  Database,
  Settings,
  LogOut,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { truncateZkId } from "@/lib/utils";

const menuItems = [
  { title: "Dashboard", url: "/", icon: Home },
  { title: "Identity", url: "/identity", icon: Shield },
  { title: "Wallets", url: "/wallets", icon: Wallet },
  { title: "Transfers", url: "/transfers", icon: Send },
  { title: "ZK Proofs", url: "/proofs", icon: FileCheck2 },
  { title: "DEX Swap", url: "/swap", icon: Repeat2 },
  { title: "Oracle Market", url: "/oracles", icon: Brain },
  { title: "Data Market", url: "/datasets", icon: Database },
  { title: "Settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logoutMutation } = useAuth();

  return (
    <Sidebar className="border-r border-sidebar-border" data-testid="sidebar">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="font-heading font-black text-lg text-primary px-4 py-6">
            ZKEncrypt AI
          </SidebarGroupLabel>
          {user && (
            <div className="px-4 py-2 mb-4">
              <p className="text-xs text-muted-foreground font-mono">zkID</p>
              <p className="text-sm text-foreground font-mono" data-testid="text-zkid">
                {truncateZkId(user.zkId)}
              </p>
            </div>
          )}
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    data-testid={`link-${item.title.toLowerCase().replace(" ", "-")}`}
                  >
                    <a href={item.url} className="flex items-center gap-3">
                      <item.icon className="h-4 w-4" />
                      <span className="font-mono">{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4" />
              <span className="font-mono">Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
