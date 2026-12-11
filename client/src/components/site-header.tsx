import { Link, useLocation } from "wouter";
import { Wallet } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const links = [
  ["/onboard", "Upload Statement"],
  ["/dashboard", "Dashboard"],
  ["/statements", "Statements"],
];

export function SiteHeader() {
  const { user, signOut } = useAuth();
  const [path] = useLocation();
  const { toast } = useToast();

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" aria-label="WalletWins home" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-br from-blue-500 to-emerald-500">
            <Wallet className="h-4 w-4 text-white" />
          </span>
          <span className="text-lg font-bold tracking-tight">WalletWins</span>
        </Link>
        {user && (
          <nav aria-label="Main" className="order-last flex w-full flex-wrap justify-center gap-x-4 text-sm lg:order-none lg:ml-4 lg:w-auto">
            {links.map(([href, label]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
                className="py-2 font-medium text-muted-foreground hover:text-foreground aria-[current=page]:text-primary">
                {label}
              </Link>
            ))}
          </nav>
        )}
        {user && <span className="order-3 w-full truncate text-center text-xs text-muted-foreground sm:order-none sm:ml-auto sm:w-auto sm:max-w-48" title={user.email}>{user.email}</span>}
        <div className={user ? "ml-auto flex items-center gap-2 sm:ml-0" : "ml-auto flex items-center gap-2"}>
          <ThemeToggle />
          {user ? (
            <Button variant="outline" size="sm" onClick={() => signOut().catch(() =>
              toast({ title: "Could not clear saved session", description: "Clear site data before reloading.", variant: "destructive" })
            )}>Sign Out</Button>
          ) : path !== "/login" && (
            <Button size="sm" asChild><Link href="/login">Sign In</Link></Button>
          )}
        </div>
      </div>
    </header>
  );
}
