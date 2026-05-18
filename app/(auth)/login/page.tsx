import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; message?: string }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Welcome back. Enter your credentials.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <LoginForm searchParams={searchParams} />
        <p className="text-sm text-muted-foreground">
          No account?{" "}
          <Link href="/signup" className="underline text-foreground">
            Sign up
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
