"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { meApi, NotificationPreferences } from "@/lib/api/me";
import { Icon, PageLoader, showToast } from "@/components/ui";

type Frequency = "IMMEDIATE" | "WEEKLY_DIGEST";

const frequencyLabels: Record<Frequency, string> = {
  IMMEDIATE: "Immediate",
  WEEKLY_DIGEST: "Weekly Digest",
};

const frequencyDescriptions: Record<Frequency, string> = {
  IMMEDIATE: "Get notified as soon as new content is published",
  WEEKLY_DIGEST: "Receive a summary email every Monday",
};

export default function NotificationsPage() {
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [showUnsubscribeConfirm, setShowUnsubscribeConfirm] = useState(false);
  
  // Prevent duplicate fetches from React Strict Mode
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (fetchedRef.current) return;
    
    async function fetchPreferences() {
      fetchedRef.current = true;
      try {
        const data = await meApi.getNotificationPreferences();
        setPreferences(data);
      } catch (err) {
        showToast.error("Failed to load notification preferences");
        fetchedRef.current = false;
      } finally {
        setLoading(false);
      }
    }
    fetchPreferences();
  }, []);

  const handleToggle = async (key: "grantsEnabled" | "challengesEnabled" | "mentorsEnabled") => {
    if (!preferences || preferences.unsubscribed) return;
    
    const newValue = !preferences[key];
    const previousPreferences = { ...preferences };
    
    // Optimistic update
    setPreferences({ ...preferences, [key]: newValue });
    setSaving(key);

    try {
      const updated = await meApi.updateNotificationPreferences({ [key]: newValue });
      setPreferences(updated);
      showToast.success(`${key.replace("Enabled", "")} notifications ${newValue ? "enabled" : "disabled"}`);
    } catch (err) {
      // Revert on error
      setPreferences(previousPreferences);
      showToast.error("Failed to update preferences");
    } finally {
      setSaving(null);
    }
  };

  const handleFrequencyChange = async (frequency: Frequency) => {
    if (!preferences || preferences.unsubscribed || preferences.frequency === frequency) return;
    
    const previousPreferences = { ...preferences };
    
    // Optimistic update
    setPreferences({ ...preferences, frequency });
    setSaving("frequency");

    try {
      const updated = await meApi.updateNotificationPreferences({ frequency });
      setPreferences(updated);
      showToast.success(`Notification frequency set to ${frequencyLabels[frequency]}`);
    } catch (err) {
      // Revert on error
      setPreferences(previousPreferences);
      showToast.error("Failed to update frequency");
    } finally {
      setSaving(null);
    }
  };

  const handleUnsubscribe = async () => {
    if (!preferences) return;
    
    const previousPreferences = { ...preferences };
    const newUnsubscribed = !preferences.unsubscribed;
    
    // Optimistic update
    setPreferences({ ...preferences, unsubscribed: newUnsubscribed });
    setShowUnsubscribeConfirm(false);
    setSaving("unsubscribed");

    try {
      const updated = await meApi.updateNotificationPreferences({ unsubscribed: newUnsubscribed });
      setPreferences(updated);
      showToast.success(newUnsubscribed ? "You have been unsubscribed from all notifications" : "You have been resubscribed to notifications");
    } catch (err) {
      // Revert on error
      setPreferences(previousPreferences);
      showToast.error("Failed to update subscription status");
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return <PageLoader />;
  }

  if (!preferences) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-12">
        <div className="text-center py-16">
          <p className="text-muted">Unable to load notification preferences.</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 text-green hover:underline"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  const isDisabled = preferences.unsubscribed;

  return (
    <div className="max-w-2xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link
          href="/profile"
          className="p-2 hover:bg-paper transition-colors"
          aria-label="Back to profile"
        >
          <Icon name="chevron-left" className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-ink">Notifications</h1>
          <p className="text-sm text-muted">Manage your email notification preferences</p>
        </div>
      </div>

      <div className="space-y-8">
        {/* Unsubscribed Banner */}
        {isDisabled && (
          <div className="p-4 bg-gold-light border border-gold rounded">
            <div className="flex items-start gap-3">
              <Icon name="info" className="w-5 h-5 text-gold-dark flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-ink">You are unsubscribed</p>
                <p className="text-sm text-muted mt-1">
                  You won&apos;t receive any email notifications. Toggle the switch below to resubscribe.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Notification Types */}
        <section className="bg-white border border-line p-6">
          <h2 className="text-lg font-semibold text-ink mb-2">Notification Types</h2>
          <p className="text-sm text-muted mb-6">
            Choose which types of content you want to be notified about.
          </p>

          <div className="space-y-4">
            <ToggleRow
              label="Grants"
              description="New grants matching your profile"
              enabled={preferences.grantsEnabled}
              onToggle={() => handleToggle("grantsEnabled")}
              disabled={isDisabled}
              saving={saving === "grantsEnabled"}
            />
            <ToggleRow
              label="Challenges"
              description="New challenges from corporates"
              enabled={preferences.challengesEnabled}
              onToggle={() => handleToggle("challengesEnabled")}
              disabled={isDisabled}
              saving={saving === "challengesEnabled"}
            />
            <ToggleRow
              label="Mentors"
              description="New mentors available for booking"
              enabled={preferences.mentorsEnabled}
              onToggle={() => handleToggle("mentorsEnabled")}
              disabled={isDisabled}
              saving={saving === "mentorsEnabled"}
            />
          </div>
        </section>

        {/* Frequency */}
        <section className="bg-white border border-line p-6">
          <h2 className="text-lg font-semibold text-ink mb-2">Email Frequency</h2>
          <p className="text-sm text-muted mb-6">
            How often would you like to receive notifications?
          </p>

          <div className="space-y-3">
            {(["IMMEDIATE", "WEEKLY_DIGEST"] as Frequency[]).map((freq) => (
              <label
                key={freq}
                className={`flex items-start gap-3 p-4 border rounded cursor-pointer transition-colors ${
                  preferences.frequency === freq
                    ? "border-green bg-green/5"
                    : "border-line hover:border-muted"
                } ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                <input
                  type="radio"
                  name="frequency"
                  value={freq}
                  checked={preferences.frequency === freq}
                  onChange={() => handleFrequencyChange(freq)}
                  disabled={isDisabled || saving === "frequency"}
                  className="mt-1 accent-green"
                />
                <div>
                  <p className="font-medium text-ink">{frequencyLabels[freq]}</p>
                  <p className="text-sm text-muted">{frequencyDescriptions[freq]}</p>
                </div>
                {saving === "frequency" && preferences.frequency === freq && (
                  <div className="ml-auto">
                    <div className="w-4 h-4 border-2 border-green border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </label>
            ))}
          </div>
        </section>

        {/* Unsubscribe */}
        <section className="bg-white border border-line p-6">
          <h2 className="text-lg font-semibold text-ink mb-2">
            {isDisabled ? "Resubscribe" : "Unsubscribe"}
          </h2>
          <p className="text-sm text-muted mb-6">
            {isDisabled
              ? "Turn notifications back on to stay updated."
              : "Stop receiving all email notifications from Outpost."}
          </p>

          {showUnsubscribeConfirm ? (
            <div className="flex items-center gap-3">
              <button
                onClick={handleUnsubscribe}
                disabled={saving === "unsubscribed"}
                className="px-4 py-2 bg-rose-dark text-white text-sm font-medium hover:bg-rose-dark/90 transition-colors disabled:opacity-50"
              >
                {saving === "unsubscribed" ? "Saving..." : "Confirm Unsubscribe"}
              </button>
              <button
                onClick={() => setShowUnsubscribeConfirm(false)}
                className="px-4 py-2 text-sm text-muted hover:text-ink transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                if (isDisabled) {
                  handleUnsubscribe();
                } else {
                  setShowUnsubscribeConfirm(true);
                }
              }}
              disabled={saving === "unsubscribed"}
              className={`px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${
                isDisabled
                  ? "bg-green text-white hover:bg-green/90"
                  : "border border-rose-dark text-rose-dark hover:bg-rose-light"
              }`}
            >
              {saving === "unsubscribed"
                ? "Saving..."
                : isDisabled
                ? "Resubscribe to Notifications"
                : "Unsubscribe from All"}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  enabled,
  onToggle,
  disabled,
  saving,
}: {
  label: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
  disabled: boolean;
  saving: boolean;
}) {
  return (
    <div className={`flex items-center justify-between py-3 border-b border-line last:border-0 ${disabled ? "opacity-50" : ""}`}>
      <div>
        <p className="font-medium text-ink">{label}</p>
        <p className="text-sm text-muted">{description}</p>
      </div>
      <div className="flex items-center gap-2">
        {saving && (
          <div className="w-4 h-4 border-2 border-green border-t-transparent rounded-full animate-spin" />
        )}
        <button
          onClick={onToggle}
          disabled={disabled || saving}
          className={`relative w-12 h-6 rounded-full transition-colors ${
            enabled ? "bg-green" : "bg-gray-300"
          } ${disabled || saving ? "cursor-not-allowed" : "cursor-pointer"}`}
          role="switch"
          aria-checked={enabled}
          aria-label={`${label} notifications`}
        >
          <span
            className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
              enabled ? "translate-x-6" : "translate-x-0"
            }`}
          />
        </button>
      </div>
    </div>
  );
}
