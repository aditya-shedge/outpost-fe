import { api } from "./client";
import { getAccessToken } from "@/lib/auth/storage";
import type {
  FounderResponse,
  ProfilePatchRequest,
  OnboardingRequest,
  IdentityResponse,
  ChangePasswordRequest,
  PitchDeckResponse,
  EnrichedProfileRequest,
  EnrichedProfile,
} from "./types";

export const meApi = {
  /**
   * Get current user profile
   */
  getMe: async (): Promise<FounderResponse> => {
    return api.get<FounderResponse>("/api/v1/me");
  },

  /**
   * Update profile fields
   */
  updateProfile: async (data: ProfilePatchRequest): Promise<FounderResponse> => {
    return api.patch<FounderResponse>("/api/v1/me", data);
  },

  /**
   * Complete onboarding
   */
  completeOnboarding: async (data: OnboardingRequest): Promise<FounderResponse> => {
    return api.post<FounderResponse>("/api/v1/me/onboarding", data);
  },

  /**
   * Change password
   */
  changePassword: async (data: ChangePasswordRequest): Promise<void> => {
    await api.put<void>("/api/v1/me/password", data);
  },

  /**
   * Get linked identities (OAuth providers)
   */
  getIdentities: async (): Promise<IdentityResponse[]> => {
    return api.get<IdentityResponse[]>("/api/v1/me/identities");
  },

  /**
   * Unlink an OAuth provider
   */
  unlinkIdentity: async (provider: string): Promise<void> => {
    await api.delete<void>(`/api/v1/me/identities/${provider}`);
  },

  // ============================================
  // Enriched Profile (FE-045)
  // Backend: PATCH /api/v1/me/profile (OP-053)
  // ============================================

  /**
   * Update enriched profile (bio and links)
   */
  updateEnrichedProfile: async (data: EnrichedProfileRequest): Promise<EnrichedProfile> => {
    return api.patch<EnrichedProfile>("/api/v1/me/profile", data);
  },

  // ============================================
  // Pitch Deck (FE-046)
  // Backend: /api/v1/me/pitch-deck (OP-052)
  // ============================================

  /**
   * Upload or replace pitch deck
   * PDF only, max 10MB
   */
  uploadPitchDeck: async (file: File): Promise<PitchDeckResponse> => {
    const formData = new FormData();
    formData.append("file", file);
    return api.upload<PitchDeckResponse>("/api/v1/me/pitch-deck", formData);
  },

  /**
   * Get pitch deck download URL
   * Returns the static URL path (for constructing links)
   */
  getPitchDeckUrl: (): string => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
    return `${baseUrl}/api/v1/me/pitch-deck`;
  },

  /**
   * Get pitch deck presigned download URL
   * Fetches with auth and follows redirect to get the actual S3 URL
   */
  getPitchDeckDownloadUrl: async (): Promise<string | null> => {
    try {
      const token = getAccessToken();
      if (!token) return null;
      
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
      
      const response = await fetch(`${baseUrl}/api/v1/me/pitch-deck`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        redirect: "follow",
      });
      
      if (response.ok) {
        // The response.url will be the final URL after redirect
        return response.url;
      }
      return null;
    } catch {
      return null;
    }
  },

  /**
   * Check if pitch deck exists
   * Attempts GET request - 302/200 means exists, 404 means not found
   */
  hasPitchDeck: async (): Promise<PitchDeckResponse | null> => {
    try {
      const token = getAccessToken();
      if (!token) return null;
      
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
      
      const response = await fetch(`${baseUrl}/api/v1/me/pitch-deck`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      // Any success means pitch deck exists
      if (response.ok) {
        return { fileName: "Pitch Deck.pdf" };
      }
      return null;
    } catch {
      return null;
    }
  },

  /**
   * Delete pitch deck
   */
  deletePitchDeck: async (): Promise<void> => {
    await api.delete<void>("/api/v1/me/pitch-deck");
  },

  // ============================================
  // Notification Preferences (OP-088)
  // Backend: /api/v1/me/notifications
  // ============================================

  /**
   * Get notification preferences
   */
  getNotificationPreferences: async (): Promise<NotificationPreferences> => {
    return api.get<NotificationPreferences>("/api/v1/me/notifications");
  },

  /**
   * Update notification preferences (partial update)
   * Only send fields you want to change
   */
  updateNotificationPreferences: async (
    data: NotificationPreferencesUpdate
  ): Promise<NotificationPreferences> => {
    return api.patch<NotificationPreferences>("/api/v1/me/notifications", data);
  },
};

// ============================================
// Notification Preferences Types (OP-088)
// ============================================

export interface NotificationPreferences {
  grantsEnabled: boolean;
  challengesEnabled: boolean;
  mentorsEnabled: boolean;
  frequency: "IMMEDIATE" | "WEEKLY_DIGEST";
  unsubscribed: boolean;
}

export interface NotificationPreferencesUpdate {
  grantsEnabled?: boolean;
  challengesEnabled?: boolean;
  mentorsEnabled?: boolean;
  frequency?: "IMMEDIATE" | "WEEKLY_DIGEST";
  unsubscribed?: boolean;
}
