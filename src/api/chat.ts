import { ApiError, apiConfig } from './client'
import { getAccessToken } from './auth'
import type { Prediction } from './types'

export interface AiChatHistoryMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface AiChatLeg {
  prediction: Partial<Prediction> & { matchState?: string | null }
  type: string
  typeLabel?: string
  odds: number
  probability: number
  rationale?: string
}

export interface AiChatRecommendation {
  kind: 'single' | 'combo' | string
  title?: string
  odds: number
  probability: number
  legs: AiChatLeg[]
}

export interface AiChatResponse {
  success: boolean
  reply: string
  error?: string | null
  recommendation?: AiChatRecommendation | null
  model?: string
}

export async function askAiChat(
  message: string,
  date: string,
  history: AiChatHistoryMessage[] = [],
): Promise<AiChatResponse> {
  const url = new URL(`${apiConfig().base}/ai/chat`, window.location.origin)
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 45_000)
  try {
    const token = await getAccessToken().catch(() => null)
    const headers: Record<string, string> = {
      accept: 'application/json',
      'content-type': 'application/json',
    }
    if (token) headers.Authorization = `Bearer ${token}`
    const response = await fetch(url.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify({ message, date, history }),
      signal: controller.signal,
    })
    if (!response.ok) {
      const kind = response.status === 401 || response.status === 403
        ? 'unauthorized'
        : response.status === 429
          ? 'rateLimited'
          : response.status >= 500
            ? 'server'
            : 'unknown'
      throw new ApiError(kind, `HTTP ${response.status}`, response.status)
    }
    const data = (await response.json()) as AiChatResponse
    if (!data || data.success === false) {
      throw new ApiError('server', data?.error || 'AI chat failed', 502)
    }
    return data
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('network', error instanceof Error ? error.message : 'Network error')
  } finally {
    window.clearTimeout(timer)
  }
}
