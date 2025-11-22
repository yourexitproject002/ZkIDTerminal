import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function truncateAddress(address: string, start = 4, end = 4): string {
  if (!address || address.length <= start + end) return address;
  return `${address.slice(0, start)}...${address.slice(-end)}`;
}

export function truncateZkId(zkId: string): string {
  if (!zkId || !zkId.startsWith("did:zk:")) return zkId;
  const id = zkId.replace("did:zk:", "");
  return `did:zk:${id.slice(0, 4)}...${id.slice(-4)}`;
}

export function formatBalance(balance: string | number, decimals = 4): string {
  const num = typeof balance === "string" ? parseFloat(balance) : balance;
  if (isNaN(num)) return "0.00";
  
  if (num === 0) return "0.00";
  if (num < 0.0001) return "< 0.0001";
  
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatUSD(amount: string | number): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "$0.00";
  
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatTimestamp(timestamp: string | Date): string {
  const date = typeof timestamp === "string" ? new Date(timestamp) : timestamp;
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error("Failed to copy:", err);
    return false;
  }
}

export function getChainIcon(chain: string): string {
  const icons: Record<string, string> = {
    SOL: "☀️",
    STRK: "⚡",
    ZEC: "🔐",
  };
  return icons[chain] || "⛓️";
}

export function getChainColor(chain: string): string {
  const colors: Record<string, string> = {
    SOL: "from-purple-500 to-pink-500",
    STRK: "from-blue-500 to-cyan-500",
    ZEC: "from-orange-500 to-yellow-500",
  };
  return colors[chain] || "from-gray-500 to-gray-600";
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    pending: "text-yellow-500",
    processing: "text-yellow-500",
    confirmed: "text-primary",
    completed: "text-primary",
    verified: "text-primary",
    failed: "text-destructive",
  };
  return colors[status.toLowerCase()] || "text-muted-foreground";
}

export function getStatusBg(status: string): string {
  const colors: Record<string, string> = {
    pending: "bg-yellow-500/10 border-yellow-500/20",
    processing: "bg-yellow-500/10 border-yellow-500/20",
    confirmed: "bg-primary/10 border-primary/20",
    completed: "bg-primary/10 border-primary/20",
    verified: "bg-primary/10 border-primary/20",
    failed: "bg-destructive/10 border-destructive/20",
  };
  return colors[status.toLowerCase()] || "bg-muted/10 border-border";
}
