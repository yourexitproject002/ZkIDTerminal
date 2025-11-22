import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, LogIn, Copy, Check, Shield } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

const registerSchema = z.object({
  username: z.string()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters")
    .regex(/^[a-zA-Z0-9_-]+$/, "Username can only contain letters, numbers, _ and -"),
  password: z.string()
    .min(12, "Password must be at least 12 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const [, setLocation] = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const [generationStep, setGenerationStep] = useState<string | null>(null);
  const [generatedZkId, setGeneratedZkId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true);
    setGenerationStep("Generating zkID and Ed25519 keypair with AES-256-GCM encryption...");
    
    try {
      const response = await apiRequest("POST", "/api/register", {
        username: data.username,
        password: data.password,
      });
      const result = await response.json();
      
      setGeneratedZkId(result.zkId);
      setGenerationStep(null);

      toast({
        title: "Account Created Successfully!",
        description: `Your zkID has been generated with encrypted Ed25519 keypair.`,
        duration: 10000,
      });
    } catch (error: any) {
      setGenerationStep(null);
      toast({
        title: "Registration Failed",
        description: error.message || "Could not create account",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const copyZkId = () => {
    if (generatedZkId) {
      navigator.clipboard.writeText(generatedZkId);
      setCopied(true);
      toast({
        title: "zkID Copied!",
        description: "Your zkID has been copied to clipboard",
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const truncateZkId = (zkId: string) => {
    // Format: did:zk:ab7h...x6k (show first 4 and last 4 after did:zk:)
    const parts = zkId.split(":");
    if (parts.length === 3 && parts[2].length > 8) {
      const id = parts[2];
      return `${parts[0]}:${parts[1]}:${id.slice(0, 4)}...${id.slice(-4)}`;
    }
    return zkId;
  };

  if (generatedZkId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center space-y-2">
            <h1 className="font-heading font-black text-5xl text-primary tracking-wider">
              ZKEncrypt AI
            </h1>
            <p className="font-mono text-sm text-muted-foreground">
              Privacy-Preserving Web3 Dashboard
            </p>
          </div>

          <Card className="border-primary/30 bg-primary/5" data-testid="card-zkid-success">
            <CardHeader>
              <CardTitle className="font-heading text-2xl text-primary flex items-center">
                <Shield className="mr-2 h-6 w-6" />
                Registration Successful!
              </CardTitle>
              <CardDescription className="font-mono">
                Your zkID has been generated and secured
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* zkID Display */}
              <div className="space-y-2">
                <label className="font-heading text-sm text-muted-foreground">
                  Your zkID (Decentralized Identity)
                </label>
                <div className="flex items-center gap-2 p-4 bg-background border border-primary/20 rounded-md">
                  <code className="flex-1 font-mono text-sm text-primary break-all" data-testid="text-zkid">
                    {truncateZkId(generatedZkId)}
                  </code>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={copyZkId}
                    className="h-8 w-8 shrink-0"
                    data-testid="button-copy-zkid"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-primary" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <p className="font-mono text-xs text-muted-foreground">
                  Full zkID: {generatedZkId}
                </p>
              </div>

              {/* Important Notice */}
              <div className="p-4 bg-primary/10 border border-primary/30 rounded-md space-y-2">
                <h3 className="font-heading text-sm text-primary">Important:</h3>
                <ul className="font-mono text-xs text-muted-foreground space-y-1">
                  <li>• Your zkID is your unique decentralized identity</li>
                  <li>• Ed25519 keypair has been generated and encrypted</li>
                  <li>• Never share your password - it protects your keys</li>
                  <li>• Your identity is secured with zero-knowledge proofs</li>
                </ul>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2">
                <Button
                  className="w-full font-heading"
                  onClick={() => setLocation("/login")}
                  data-testid="button-proceed-login"
                >
                  <LogIn className="mr-2 h-4 w-4" />
                  Proceed to Login
                </Button>
                <Button
                  variant="outline"
                  className="w-full font-heading"
                  onClick={copyZkId}
                >
                  <Copy className="mr-2 h-4 w-4" />
                  Copy zkID Again
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="text-center">
            <p className="font-mono text-xs text-muted-foreground">
              © 2025 ZKEncrypt AI | Zero-Knowledge Encryption
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-2">
          <h1 className="font-heading font-black text-5xl text-primary tracking-wider">
            ZKEncrypt AI
          </h1>
          <p className="font-mono text-sm text-muted-foreground">
            Privacy-Preserving Web3 Dashboard
          </p>
        </div>

        <Card className="border-card-border" data-testid="card-register">
          <CardHeader>
            <CardTitle className="font-heading text-2xl text-primary">
              <UserPlus className="inline-block mr-2 h-6 w-6" />
              Create Account
            </CardTitle>
            <CardDescription className="font-mono">
              Generate your zkID and secure decentralized identity
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-heading">Username</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Choose username"
                          className="font-mono"
                          data-testid="input-username"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription className="font-mono text-xs">
                        3-20 characters, letters, numbers, _ and - only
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
                      <FormLabel className="font-heading">Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Create strong password"
                          className="font-mono"
                          data-testid="input-password"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription className="font-mono text-xs">
                        Min 12 chars with uppercase, lowercase, number, special char
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-heading">Confirm Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Confirm password"
                          className="font-mono"
                          data-testid="input-confirm-password"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="p-3 bg-primary/10 border border-primary/30 rounded-md">
                  <p className="font-mono text-xs text-muted-foreground">
                    Upon registration, a unique zkID (did:zk:xxx) will be generated along with an encrypted Ed25519 keypair for zero-knowledge proofs.
                  </p>
                </div>

                {generationStep && (
                  <div className="p-3 bg-primary/10 border border-primary/30 rounded-md flex items-center gap-3" data-testid="progress-indicator">
                    <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <span className="font-mono text-sm text-primary">{generationStep}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full font-heading"
                  disabled={isLoading}
                  data-testid="button-register"
                >
                  {isLoading ? "Creating Account..." : "Create Account"}
                </Button>
              </form>
            </Form>

            <div className="mt-6 text-center">
              <p className="font-mono text-sm text-muted-foreground mb-2">
                Already have a zkID?
              </p>
              <Button
                variant="outline"
                className="font-heading"
                onClick={() => setLocation("/login")}
                data-testid="button-go-login"
              >
                <LogIn className="mr-2 h-4 w-4" />
                Login
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="text-center">
          <p className="font-mono text-xs text-muted-foreground">
            © 2025 ZKEncrypt AI | Zero-Knowledge Encryption
          </p>
        </div>
      </div>
    </div>
  );
}
