import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Package, Search, Clock, CheckCircle2, FileText, Rocket } from 'lucide-react'
import { capsulesApi, Capsule } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'

export function Dashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['capsules'],
    queryFn: () => capsulesApi.list(),
  })

  const capsules = data?.capsules || []
  const totalCapsules = capsules.length
  const recentCapsules = capsules.slice(0, 5)

  if (error) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-semibold text-destructive">Error loading capsules</p>
          <p className="text-sm text-muted-foreground mt-2">
            {error instanceof Error ? error.message : 'Unknown error'}
          </p>
          <p className="text-sm text-muted-foreground mt-4">
            Make sure the API server is running on port 3001
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Manage your AI expertise capsules
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Capsules</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{isLoading ? '...' : totalCapsules}</div>
            <p className="text-xs text-muted-foreground">
              {totalCapsules === 0 ? 'Get started by creating one' : 'Across all categories'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{isLoading ? '...' : totalCapsules}</div>
            <p className="text-xs text-muted-foreground">
              Ready to deploy
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Deployments</CardTitle>
            <Rocket className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              Coming in Sprint 2
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Updated</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoading ? '...' : recentCapsules.length > 0 ? formatDate(recentCapsules[0].updated_at) : 'Never'}
            </div>
            <p className="text-xs text-muted-foreground">
              Last modification
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Common tasks to get you started</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <Link to="/capsules/new">
            <Button variant="outline" className="w-full justify-start">
              <FileText className="mr-2 h-4 w-4" />
              Create New Capsule
            </Button>
          </Link>
          <Button variant="outline" className="w-full justify-start" disabled>
            <Rocket className="mr-2 h-4 w-4" />
            Deploy Capsule (Sprint 2)
          </Button>
          <Button variant="outline" className="w-full justify-start" disabled>
            <Package className="mr-2 h-4 w-4" />
            Import from File
            </Button>
        </CardContent>
      </Card>

      {/* Recent Capsules */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold tracking-tight">Recent Capsules</h2>
          <Link to="/">
            <Button variant="ghost" size="sm">View All →</Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading capsules...</p>
          </div>
        ) : capsules.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <Package className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-semibold mb-2">No capsules yet</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Get started by creating your first AI expertise capsule
              </p>
              <Link to="/capsules/new">
                <Button>
                  <FileText className="mr-2 h-4 w-4" />
                  Create Your First Capsule
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {recentCapsules.map((capsule) => (
              <CapsuleCard key={capsule.id} capsule={capsule} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function CapsuleCard({ capsule }: { capsule: Capsule }) {
  return (
    <Link to={`/capsules/${capsule.id}`}>
      <Card className="hover:bg-accent/50 transition-colors cursor-pointer">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                {capsule.name}
                <span className="text-xs font-normal text-muted-foreground">
                  v{capsule.metadata.version}
                </span>
              </CardTitle>
              <CardDescription>{capsule.description}</CardDescription>
            </div>
            <span className="text-xs text-muted-foreground">
              {formatDate(capsule.updated_at)}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            {capsule.metadata.author && (
              <span>By {capsule.metadata.author}</span>
            )}
            {capsule.metadata.tags && capsule.metadata.tags.length > 0 && (
              <div className="flex gap-2">
                {capsule.metadata.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center rounded-md bg-secondary px-2 py-1 text-xs"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
