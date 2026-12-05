/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Designed & built by Krish & Ihsan. All Rights Reserved.
 *
 * S-L.5 /auth/error: Dedicated Authentication Error Screen
 * Shows friendly authentication failure explanations from OAuth flow, with retry options.
 */

import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppSettings } from '../../hooks/useAppSettings';
import PageContainer from '../../components/common/PageContainer';
import PageHeader from '../../components/common/PageHeader';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { PageEnter } from '../../components/motion';
import {
  extractOAuthErrorFromUrl,
  mapOAuthErrorToFriendlyMessage,
} from '../../utils/oauthError';
import {
  AlertTriangle,
  ArrowLeft,
  RefreshCw,
  Mail,
  ShieldAlert,
} from 'lucide-react';

export default function AuthErrorPage() {
  const [searchParams] = useSearchParams();
  const { supportEmail } = useAppSettings();

  const rawError = extractOAuthErrorFromUrl() || searchParams.get('error') || 'Authentication interrupted';
  const friendlyMessage = mapOAuthErrorToFriendlyMessage(rawError);

  return (
    <PageEnter className="py-12 sm:py-20 bg-bg min-h-[calc(100dvh-64px)] flex items-center justify-center">
      <PageContainer className="max-w-md w-full space-y-6">
        <PageHeader
          title="Sign-In Interrupted"
          subtitle="We were unable to complete your Google institutional authentication."
          badge="Authentication Notice"
          variant="public"
          className="text-center"
        />

        <Card className="border border-line bg-surface p-6 sm:p-8 rounded-[24px] shadow-xs text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-danger-soft text-danger border border-danger/30 flex items-center justify-center mx-auto shadow-2xs">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <Badge variant="danger" size="sm" className="font-semibold uppercase tracking-wider">
              Verification Block
            </Badge>
            <p className="text-xs sm:text-sm text-ink leading-relaxed font-medium">
              {friendlyMessage}
            </p>
          </div>

          <div className="flex flex-col gap-3 pt-2">
            <Link to="/login" className="w-full">
              <Button variant="primary" size="md" className="w-full gap-2">
                <RefreshCw className="w-4 h-4" />
                <span>Try Signing In Again</span>
              </Button>
            </Link>

            <Link to="/" className="w-full">
              <Button variant="secondary" size="md" className="w-full gap-2">
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Home</span>
              </Button>
            </Link>

            <a
              href={`mailto:${supportEmail}?subject=Authentication%20Error%20Assistance&body=I%20encountered%20the%20following%20sign-in%20error:%20${encodeURIComponent(friendlyMessage)}`}
              className="w-full"
            >
              <Button variant="ghost" size="sm" className="w-full gap-2 text-xs text-muted hover:text-ink">
                <Mail className="w-3.5 h-3.5" />
                <span>Contact College Support</span>
              </Button>
            </a>
          </div>
        </Card>
      </PageContainer>
    </PageEnter>
  );
}
