import { useQuery } from '@tanstack/react-query'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Edit, Trash2, Download, Rocket } from 'lucide-react'
import { capsulesApi } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'

export function CapsuleDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: capsule, isLoading, error } = useQuery({
    queryKey: ['capsule', id],
    queryFn: () => capsulesApi.get(id!),
    enabled: !!id,
  })

  const handleDelete = async () => {
    if (!id || !confirm('Are you sure you want to delete this capsule?')) return

    try {
      await capsulesApi.delete(id)
      navigate('/')
    } catch (error) {
      alert('Failed to delete capsule')
    }
  }

  const handleExport = async () => {
    if (!id) return

    try {
      const blob = await capsulesApi.export(id)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${capsule?.name || 'capsule'}.md`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      alert('Failed to export capsule')
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <p className="text-muted-foreground">Loading capsule...</p>
      </div>
    )
  }

  if (error || !capsule) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-semibold text-destructive">Capsule not found</p>
          <Link to="/">
            <Button variant="link" className="mt-4">
              ← Back to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{capsule.name}</h1>
            <p className="text-muted-foreground">{capsule.description}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Link to={`/capsules/${id}/edit`}>
            <Button variant="outline">
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </Link>
          <Button variant="destructive" onClick={handleDelete}>
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      {/* Metadata */}
      <Card>
        <CardHeader>
          <CardTitle>Metadata</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="font-medium text-muted-foreground">Version</dt>
              <dd className="mt-1">{capsule.metadata.version}</dd>
            </div>
            {capsule.metadata.author && (
              <div>
                <dt className="font-medium text-muted-foreground">Author</dt>
                <dd className="mt-1">{capsule.metadata.author}</dd>
              </div>
            )}
            <div>
              <dt className="font-medium text-muted-foreground">Created</dt>
              <dd className="mt-1">{formatDate(capsule.created_at)}</dd>
            </div>
            <div>
              <dt className="font-medium text-muted-foreground">Updated</dt>
              <dd className="mt-1">{formatDate(capsule.updated_at)}</dd>
            </div>
            {capsule.metadata.llms && capsule.metadata.llms.length > 0 && (
              <div className="col-span-2">
                <dt className="font-medium text-muted-foreground">Compatible LLMs</dt>
                <dd className="mt-1 flex gap-2">
                  {capsule.metadata.llms.map((llm) => (
                    <span
                      key={llm}
                      className="inline-flex items-center rounded-md bg-secondary px-2 py-1"
                    >
                      {llm}
                    </span>
                  ))}
                </dd>
              </div>
            )}
            {capsule.metadata.tags && capsule.metadata.tags.length > 0 && (
              <div className="col-span-2">
                <dt className="font-medium text-muted-foreground">Tags</dt>
                <dd className="mt-1 flex gap-2">
                  {capsule.metadata.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center rounded-md bg-secondary px-2 py-1"
                    >
                      {tag}
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>

      {/* Deployments */}
      <Card>
        <CardHeader>
          <CardTitle>Deployments</CardTitle>
          <CardDescription>Manage where this capsule is deployed</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Rocket className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Deployment Coming Soon</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Deploy to Claude, GPT-4, and Ollama in Sprint 2
            </p>
            <Button disabled>
              <Rocket className="mr-2 h-4 w-4" />
              Deploy Capsule
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Content Preview */}
      <Card>
        <CardHeader>
          <CardTitle>Content Preview</CardTitle>
          <CardDescription>Markdown content with frontmatter</CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="p-4 bg-muted rounded-lg overflow-x-auto text-sm">
            {capsule.content}
          </pre>
        </CardContent>
      </Card>
    </div>
  )
}
