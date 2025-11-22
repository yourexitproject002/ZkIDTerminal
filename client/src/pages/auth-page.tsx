import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Redirect } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(12, "Password must be at least 12 characters"),
});

type LoginFormData = z.infer<typeof loginSchema>;
type RegisterFormData = z.infer<typeof registerSchema>;

export default function AuthPage() {
  const { user, loginMutation, registerMutation } = useAuth();
  const [activeTab, setActiveTab] = useState<string>("login");

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const registerForm = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { username: "", password: "" },
  });

  useEffect(() => {
    if (user) return;
  }, [user]);

  if (user) {
    return <Redirect to="/" />;
  }

  const handleLogin = (data: LoginFormData) => {
    loginMutation.mutate(data);
  };

  const handleRegister = (data: RegisterFormData) => {
    registerMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-6xl grid md:grid-cols-2 gap-8 items-center">
        {/* Left side - Auth forms */}
        <div className="w-full">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="login" data-testid="tab-login">Login</TabsTrigger>
              <TabsTrigger value="register" data-testid="tab-register">Register</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <Card className="border-card-border">
                <CardHeader>
                  <CardTitle className="font-heading text-2xl">Welcome Back</CardTitle>
                  <CardDescription className="font-mono">
                    Enter your credentials to access your zkID
                  </CardDescription>
                </CardHeader>
                <form onSubmit={loginForm.handleSubmit(handleLogin)}>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="login-username" className="font-mono">Username</Label>
                      <Input
                        id="login-username"
                        data-testid="input-username"
                        {...loginForm.register("username")}
                        className="font-mono"
                      />
                      {loginForm.formState.errors.username && (
                        <p className="text-sm text-destructive font-mono">
                          {loginForm.formState.errors.username.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="login-password" className="font-mono">Password</Label>
                      <Input
                        id="login-password"
                        data-testid="input-password"
                        type="password"
                        {...loginForm.register("password")}
                        className="font-mono"
                      />
                      {loginForm.formState.errors.password && (
                        <p className="text-sm text-destructive font-mono">
                          {loginForm.formState.errors.password.message}
                        </p>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button
                      type="submit"
                      className="w-full font-heading"
                      disabled={loginMutation.isPending}
                      data-testid="button-login"
                    >
                      {loginMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Login
                    </Button>
                  </CardFooter>
                </form>
              </Card>
            </TabsContent>

            <TabsContent value="register">
              <Card className="border-card-border">
                <CardHeader>
                  <CardTitle className="font-heading text-2xl">Create Account</CardTitle>
                  <CardDescription className="font-mono">
                    Generate your zkID and start using privacy-preserving transfers
                  </CardDescription>
                </CardHeader>
                <form onSubmit={registerForm.handleSubmit(handleRegister)}>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="register-username" className="font-mono">Username</Label>
                      <Input
                        id="register-username"
                        data-testid="input-register-username"
                        {...registerForm.register("username")}
                        className="font-mono"
                      />
                      {registerForm.formState.errors.username && (
                        <p className="text-sm text-destructive font-mono">
                          {registerForm.formState.errors.username.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="register-password" className="font-mono">Password</Label>
                      <Input
                        id="register-password"
                        data-testid="input-register-password"
                        type="password"
                        {...registerForm.register("password")}
                        className="font-mono"
                        placeholder="Min 12 characters"
                      />
                      {registerForm.formState.errors.password && (
                        <p className="text-sm text-destructive font-mono">
                          {registerForm.formState.errors.password.message}
                        </p>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button
                      type="submit"
                      className="w-full font-heading"
                      disabled={registerMutation.isPending}
                      data-testid="button-register"
                    >
                      {registerMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Create zkID
                    </Button>
                  </CardFooter>
                </form>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right side - Hero/Info */}
        <div className="hidden md:block space-y-6">
          <div className="flex items-center gap-4 mb-8">
            <div className="h-16 w-16 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
              <Shield className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h1 className="font-heading font-black text-4xl text-primary">ZKEncrypt AI</h1>
              <p className="font-mono text-muted-foreground">Privacy-Preserving Blockchain Dashboard</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-accent border border-accent-foreground/10">
              <h3 className="font-heading font-bold text-lg mb-2">Zero-Knowledge Identity</h3>
              <p className="font-mono text-sm text-muted-foreground">
                Generate a unique zkID with Ed25519 keypair for privacy-preserving authentication
              </p>
            </div>

            <div className="p-4 rounded-lg bg-accent border border-accent-foreground/10">
              <h3 className="font-heading font-bold text-lg mb-2">Multi-Blockchain Support</h3>
              <p className="font-mono text-sm text-muted-foreground">
                Create and manage wallets for Solana, Starknet, and Zcash with encrypted storage
              </p>
            </div>

            <div className="p-4 rounded-lg bg-accent border border-accent-foreground/10">
              <h3 className="font-heading font-bold text-lg mb-2">FHE Privacy Transfers</h3>
              <p className="font-mono text-sm text-muted-foreground">
                Send encrypted transactions with ZK proofs and 98% cost reduction via Light Protocol
              </p>
            </div>

            <div className="p-4 rounded-lg bg-accent border border-accent-foreground/10">
              <h3 className="font-heading font-bold text-lg mb-2">Oracle & Data Marketplace</h3>
              <p className="font-mono text-sm text-muted-foreground">
                Query AI oracles and trade encrypted datasets with x402 micropayments
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
