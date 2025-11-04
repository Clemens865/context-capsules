import { Outlet, Link, useLocation } from 'react-router-dom'
import { Package2, Home, Settings, HelpCircle } from 'lucide-react'

export function Layout() {
  const location = useLocation()

  const isActive = (path: string) => {
    return location.pathname === path
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center">
          <div className="mr-4 flex items-center space-x-2">
            <Package2 className="h-6 w-6 text-primary" />
            <span className="hidden font-bold sm:inline-block">
              Context Capsules
            </span>
          </div>
          <nav className="flex items-center space-x-6 text-sm font-medium">
            <Link
              to="/"
              className={`transition-colors hover:text-foreground/80 ${
                isActive('/') ? 'text-foreground' : 'text-foreground/60'
              }`}
            >
              <span className="flex items-center gap-2">
                <Home className="h-4 w-4" />
                Dashboard
              </span>
            </Link>
            <Link
              to="/settings"
              className={`transition-colors hover:text-foreground/80 ${
                isActive('/settings') ? 'text-foreground' : 'text-foreground/60'
              }`}
            >
              <span className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Settings
              </span>
            </Link>
            <Link
              to="/help"
              className={`transition-colors hover:text-foreground/80 ${
                isActive('/help') ? 'text-foreground' : 'text-foreground/60'
              }`}
            >
              <span className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4" />
                Help
              </span>
            </Link>
          </nav>
          <div className="ml-auto flex items-center space-x-4">
            <Link
              to="/capsules/new"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              + New Capsule
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container py-6">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t py-6 md:py-0">
        <div className="container flex flex-col items-center justify-between gap-4 md:h-16 md:flex-row">
          <p className="text-center text-sm leading-loose text-muted-foreground md:text-left">
            Built with Context Capsules. Open source AI expertise manager.
          </p>
          <div className="flex gap-4 text-sm text-muted-foreground">
            <a href="#" className="hover:text-foreground">Docs</a>
            <a href="#" className="hover:text-foreground">GitHub</a>
            <a href="#" className="hover:text-foreground">Discord</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
