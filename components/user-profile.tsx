'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/auth-context';
import { User, Award } from 'lucide-react';
import type { UserProfile as UserProfileType, StripeAccountStatus } from '@/lib/auth-helpers';
import { ShopCard } from '@/components/shop-card';

interface UserProfileProps {
  // Optional props from server component - if provided, use these instead of useAuth
  serverUser?: any;
  serverProfile?: UserProfileType | null;
  serverStripeStatus?: StripeAccountStatus;
}

export function UserProfile({
  serverUser,
  serverProfile,
  serverStripeStatus,
}: UserProfileProps = {}) {
  const authHook = useAuth();

  // Use server props if available, otherwise fall back to useAuth hook
  const user = serverUser || authHook.user;
  const profile = serverProfile !== undefined ? serverProfile : authHook.profile;
  const loading = serverUser ? false : authHook.loading; // If server props provided, not loading
  const isAuthenticated = serverUser ? !!serverUser : authHook.isAuthenticated;
  const refreshProfile = authHook.refreshProfile;
  const signOut = authHook.signOut;
  const openAuthModal = authHook.openAuthModal;

  const [currentProfile, setCurrentProfile] = useState(profile);

  // Update local profile state when profile changes
  useEffect(() => {
    setCurrentProfile(profile);
  }, [profile]);

  const handleAvatarUpload = async (avatarUrl: string | null) => {
    console.log('[AVATAR DEBUG] handleAvatarUpload called with URL:', avatarUrl);
    console.log('[AVATAR DEBUG] Current profile before refresh:', profile);
    console.log('[AVATAR DEBUG] Current profile avatar_url:', profile?.avatar_url);

    if (!avatarUrl) {
      // Photo was removed
      await refreshProfile();
      return;
    }

    // Wait for database to be ready
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Refresh profile and get the updated profile
    console.log('[AVATAR DEBUG] Calling refreshProfile...');
    const updatedProfile = await refreshProfile();

    if (updatedProfile) {
      console.log('[AVATAR DEBUG] Updated profile received:', updatedProfile);
      console.log('[AVATAR DEBUG] Updated avatar_url:', updatedProfile.avatar_url);
      console.log('[AVATAR DEBUG] Expected avatar_url:', avatarUrl);
      console.log('[AVATAR DEBUG] URLs match?', updatedProfile.avatar_url === avatarUrl);

      // Check if the URL matches
      if (updatedProfile.avatar_url !== avatarUrl) {
        console.error(
          "[AVATAR DEBUG] URLs don't match! DB has:",
          updatedProfile.avatar_url,
          'Expected:',
          avatarUrl
        );
        // Try one more refresh
        await new Promise(resolve => setTimeout(resolve, 500));
        const retryProfile = await refreshProfile();
        if (retryProfile && retryProfile.avatar_url !== avatarUrl) {
          console.error('[AVATAR DEBUG] Still mismatched after retry. Forcing reload...');
          setTimeout(() => window.location.reload(), 500);
        }
      } else {
        console.log('[AVATAR DEBUG] URLs match! Success!');
      }
    } else {
      console.error('[AVATAR DEBUG] refreshProfile returned null! Forcing reload...');
      setTimeout(() => window.location.reload(), 500);
    }
  };

  const userInitials = currentProfile?.full_name
    ? currentProfile.full_name
        .split(' ')
        .map(n => n[0])
        .join('')
        .toUpperCase()
    : user?.email?.charAt(0).toUpperCase() || 'U';

  const handleSignOut = async () => {
    await signOut();
    window.location.href = '/';
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!isAuthenticated) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            User Profile
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground mb-4">Please log in to view your profile.</p>
          <Button onClick={() => openAuthModal('login')}>Log In</Button>
        </CardContent>
      </Card>
    );
  }

  const shopProfile = currentProfile ?? profile;

  return (
    <div className="space-y-6">
      {/* The shop page header, editable in place */}
      {user && shopProfile && (
        <ShopCard
          userId={user.id}
          profile={shopProfile}
          initials={userInitials}
          onAvatarChange={handleAvatarUpload}
          onSaved={async () => {
            const updated = await refreshProfile();
            if (updated) setCurrentProfile(updated);
          }}
        />
      )}

      {/* Private account details */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-5 w-5" />
            Account
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <span className="text-sm font-medium">Email:</span>
              <p className="text-sm text-muted-foreground break-all">{user?.email}</p>
            </div>
            <div>
              <span className="text-sm font-medium">Pattern Points:</span>
              <div className="flex items-center gap-2 mt-1">
                <Badge className="text-sm font-semibold bg-brand-soft text-brand-deep border border-brand-line hover:bg-brand-soft">
                  <Award className="h-3 w-3 mr-1" />
                  {currentProfile?.pattern_points ?? profile?.pattern_points ?? 0} pts
                </Badge>
              </div>
            </div>
            <div>
              <span className="text-sm font-medium">Member Since:</span>
              <p className="text-sm text-muted-foreground">
                {user?.created_at ? new Date(user.created_at).toLocaleDateString() : 'Unknown'}
              </p>
            </div>
          </div>
          <div className="pt-4 border-t">
            <Button variant="outline" onClick={handleSignOut}>
              Sign Out
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
