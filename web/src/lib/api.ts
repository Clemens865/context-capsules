/**
 * API client for Context Capsules backend
 */
import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface Capsule {
  id: string;
  name: string;
  description: string;
  content: string;
  metadata: CapsuleMetadata;
  created_at: string;
  updated_at: string;
}

export interface CapsuleMetadata {
  version: string;
  name: string;
  description: string;
  author?: string;
  created: string;
  updated: string;
  llms?: string[];
  min_context?: string;
  capsule_version: string;
  parent_version?: string | null;
  tags?: string[];
  category?: string;
}

export interface CapsuleListResponse {
  capsules: Capsule[];
  total: number;
  limit?: number;
  offset: number;
}

export interface ValidationResult {
  valid: boolean;
  parsed?: any;
  errors?: any[];
}

// Capsules API
export const capsulesApi = {
  // List all capsules
  list: async (params?: {
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<CapsuleListResponse> => {
    const { data } = await api.get('/capsules', { params });
    return data;
  },

  // Get capsule by ID
  get: async (id: string): Promise<Capsule> => {
    const { data } = await api.get(`/capsules/${id}`);
    return data;
  },

  // Create new capsule
  create: async (content: string, skipValidation = false): Promise<Capsule> => {
    const { data } = await api.post('/capsules', { content, skipValidation });
    return data;
  },

  // Update capsule
  update: async (id: string, content: string, skipValidation = false): Promise<Capsule> => {
    const { data } = await api.put(`/capsules/${id}`, { content, skipValidation });
    return data;
  },

  // Delete capsule
  delete: async (id: string): Promise<void> => {
    await api.delete(`/capsules/${id}`);
  },

  // Export capsule
  export: async (id: string): Promise<Blob> => {
    const { data } = await api.get(`/capsules/${id}/export`, {
      responseType: 'blob',
    });
    return data;
  },

  // Import capsule
  import: async (content: string, overwrite = false, skipValidation = false): Promise<Capsule> => {
    const { data } = await api.post('/capsules/import', {
      content,
      overwrite,
      skipValidation,
    });
    return data;
  },

  // Validate capsule content
  validate: async (content: string): Promise<ValidationResult> => {
    const { data } = await api.post('/capsules/validate', { content });
    return data;
  },
};

// Deployments API (placeholder for Sprint 2)
export const deploymentsApi = {
  list: async (): Promise<any> => {
    const { data } = await api.get('/deployments');
    return data;
  },

  deploy: async (capsuleId: string, platform: string): Promise<any> => {
    const { data } = await api.post(`/deployments/${capsuleId}/deploy`, { platform });
    return data;
  },
};

export default api;
