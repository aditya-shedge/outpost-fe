import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NotificationsPage from "./page";

// Mock the meApi
const mockGetNotificationPreferences = jest.fn();
const mockUpdateNotificationPreferences = jest.fn();

jest.mock("@/lib/api/me", () => ({
  meApi: {
    getNotificationPreferences: (...args: unknown[]) => mockGetNotificationPreferences(...args),
    updateNotificationPreferences: (...args: unknown[]) => mockUpdateNotificationPreferences(...args),
  },
}));

// Mock showToast
const mockShowToastSuccess = jest.fn();
const mockShowToastError = jest.fn();

jest.mock("@/components/ui", () => ({
  Icon: ({ name, className }: { name: string; className?: string }) => (
    <span data-testid={`icon-${name}`} className={className} />
  ),
  PageLoader: () => <div data-testid="page-loader">Loading...</div>,
  showToast: {
    success: (...args: unknown[]) => mockShowToastSuccess(...args),
    error: (...args: unknown[]) => mockShowToastError(...args),
  },
}));

const defaultPreferences = {
  grantsEnabled: true,
  challengesEnabled: true,
  mentorsEnabled: false,
  frequency: "WEEKLY_DIGEST" as const,
  unsubscribed: false,
};

describe("NotificationsPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetNotificationPreferences.mockResolvedValue(defaultPreferences);
    mockUpdateNotificationPreferences.mockImplementation((data) =>
      Promise.resolve({ ...defaultPreferences, ...data })
    );
  });

  it("loads and displays current preferences", async () => {
    render(<NotificationsPage />);

    // Shows loader initially
    expect(screen.getByTestId("page-loader")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Notifications")).toBeInTheDocument();
    });

    // Check toggles reflect loaded state
    const grantsToggle = screen.getByRole("switch", { name: /grants notifications/i });
    const challengesToggle = screen.getByRole("switch", { name: /challenges notifications/i });
    const mentorsToggle = screen.getByRole("switch", { name: /mentors notifications/i });

    expect(grantsToggle).toHaveAttribute("aria-checked", "true");
    expect(challengesToggle).toHaveAttribute("aria-checked", "true");
    expect(mentorsToggle).toHaveAttribute("aria-checked", "false");

    // Check frequency
    const weeklyRadio = screen.getByRole("radio", { name: /weekly digest/i });
    expect(weeklyRadio).toBeChecked();
  });

  it("toggles grant notifications and shows success toast", async () => {
    const user = userEvent.setup();
    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("Notifications")).toBeInTheDocument();
    });

    const grantsToggle = screen.getByRole("switch", { name: /grants notifications/i });
    await user.click(grantsToggle);

    await waitFor(() => {
      expect(mockUpdateNotificationPreferences).toHaveBeenCalledWith({ grantsEnabled: false });
    });

    expect(mockShowToastSuccess).toHaveBeenCalledWith("grants notifications disabled");
  });

  it("changes frequency and shows success toast", async () => {
    const user = userEvent.setup();
    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("Notifications")).toBeInTheDocument();
    });

    const immediateRadio = screen.getByRole("radio", { name: /immediate/i });
    await user.click(immediateRadio);

    await waitFor(() => {
      expect(mockUpdateNotificationPreferences).toHaveBeenCalledWith({ frequency: "IMMEDIATE" });
    });

    expect(mockShowToastSuccess).toHaveBeenCalledWith("Notification frequency set to Immediate");
  });

  it("shows confirmation before unsubscribing", async () => {
    const user = userEvent.setup();
    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("Notifications")).toBeInTheDocument();
    });

    // Click unsubscribe button
    const unsubscribeButton = screen.getByRole("button", { name: /unsubscribe from all/i });
    await user.click(unsubscribeButton);

    // Confirmation should appear
    expect(screen.getByRole("button", { name: /confirm unsubscribe/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();
  });

  it("cancels unsubscribe when cancel clicked", async () => {
    const user = userEvent.setup();
    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("Notifications")).toBeInTheDocument();
    });

    // Click unsubscribe, then cancel
    await user.click(screen.getByRole("button", { name: /unsubscribe from all/i }));
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    // Confirmation should be gone, original button back
    expect(screen.queryByRole("button", { name: /confirm unsubscribe/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /unsubscribe from all/i })).toBeInTheDocument();
    expect(mockUpdateNotificationPreferences).not.toHaveBeenCalled();
  });

  it("unsubscribes after confirmation", async () => {
    const user = userEvent.setup();
    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("Notifications")).toBeInTheDocument();
    });

    // Click unsubscribe, then confirm
    await user.click(screen.getByRole("button", { name: /unsubscribe from all/i }));
    await user.click(screen.getByRole("button", { name: /confirm unsubscribe/i }));

    await waitFor(() => {
      expect(mockUpdateNotificationPreferences).toHaveBeenCalledWith({ unsubscribed: true });
    });

    expect(mockShowToastSuccess).toHaveBeenCalledWith("You have been unsubscribed from all notifications");
  });

  it("disables toggles when unsubscribed", async () => {
    mockGetNotificationPreferences.mockResolvedValue({
      ...defaultPreferences,
      unsubscribed: true,
    });

    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("Notifications")).toBeInTheDocument();
    });

    // Should show unsubscribed banner
    expect(screen.getByText("You are unsubscribed")).toBeInTheDocument();

    // Toggles should be disabled
    const grantsToggle = screen.getByRole("switch", { name: /grants notifications/i });
    expect(grantsToggle).toBeDisabled();

    // Resubscribe button should be shown instead of unsubscribe
    expect(screen.getByRole("button", { name: /resubscribe to notifications/i })).toBeInTheDocument();
  });

  it("reverts optimistic update on API error", async () => {
    const user = userEvent.setup();
    mockUpdateNotificationPreferences.mockRejectedValueOnce(new Error("Network error"));

    render(<NotificationsPage />);

    await waitFor(() => {
      expect(screen.getByText("Notifications")).toBeInTheDocument();
    });

    const grantsToggle = screen.getByRole("switch", { name: /grants notifications/i });
    expect(grantsToggle).toHaveAttribute("aria-checked", "true");

    await user.click(grantsToggle);

    await waitFor(() => {
      expect(mockShowToastError).toHaveBeenCalledWith("Failed to update preferences");
    });

    // Should revert back to original state
    expect(grantsToggle).toHaveAttribute("aria-checked", "true");
  });

  it("shows error toast when loading fails", async () => {
    mockGetNotificationPreferences.mockRejectedValueOnce(new Error("Failed to load"));

    render(<NotificationsPage />);

    await waitFor(() => {
      expect(mockShowToastError).toHaveBeenCalledWith("Failed to load notification preferences");
    });
  });
});
