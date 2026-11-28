import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Image as ImageIcon,
  CheckCircle2,
  XCircle,
  Trash2,
  Star,
  HardDrive,
  AlertTriangle,
  RotateCcw,
  Flag,
  Calendar,
  Filter,
  RefreshCw,
} from 'lucide-react';
import Card, { CardContent } from '../common/Card';
import Badge from '../common/Badge';
import Button from '../common/Button';
import Spinner from '../common/Spinner';
import EmptyState from '../common/EmptyState';
import AppSegmented from '../app/AppSegmented';
import AppSelect from '../app/AppSelect';
import AdminGalleryUploadPanel from './AdminGalleryUploadPanel';
import { adminService } from '../../services/adminService';
import { usePublicGalleryPeriods } from '../../hooks/usePublicGallery';
import { useToast } from '../../context/ToastContext';

export default function AdminGalleryTab({
  events = [],
  currentUser,
  onPhotoCountChange,
}) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { data: periodsData = [] } = usePublicGalleryPeriods();

  const [subTab, setSubTab] = useState('approved'); // 'approved' | 'pending' | 'removal' | 'all'
  const [selectedPeriod, setSelectedPeriod] = useState('all');
  const [selectedEventId, setSelectedEventId] = useState('all');

  const [photos, setPhotos] = useState([]);
  const [removalRequests, setRemovalRequests] = useState([]);
  const [storageUsage, setStorageUsage] = useState({ usedBytes: 0, limitBytes: 1073741824, usagePct: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isActionInProgress, setIsActionInProgress] = useState(false);

  // Load photos and removal requests
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [photosData, removalData, storageData] = await Promise.all([
        adminService.getGalleryPhotos(subTab === 'removal' ? 'all' : subTab, {
          period: selectedPeriod !== 'all' ? selectedPeriod : null,
          eventId: selectedEventId !== 'all' ? selectedEventId : null,
        }),
        adminService.getRemovalRequests(),
        adminService.getStorageUsage(),
      ]);

      setPhotos(photosData || []);
      setRemovalRequests(removalData || []);
      if (storageData) setStorageUsage(storageData);

      // Report pending photos count
      const pendingCount = (photosData || []).filter((p) => p.status === 'pending').length;
      if (onPhotoCountChange) onPhotoCountChange(pendingCount);
    } catch (err) {
      console.warn('Error loading admin gallery data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [subTab, selectedPeriod, selectedEventId, onPhotoCountChange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Approve photo
  const handleApprove = async (photo) => {
    setIsActionInProgress(true);
    try {
      await adminService.reviewGalleryPhoto(photo.id, { status: 'approved' });
      showToast('Photo approved and live in the public moments carousel!', 'success');
      queryClient.invalidateQueries({ queryKey: ['public-gallery-carousel'] });
      queryClient.invalidateQueries({ queryKey: ['public-gallery-periods'] });
      loadData();
    } catch (err) {
      showToast(err.message || 'Failed to approve photo.', 'error');
    } finally {
      setIsActionInProgress(false);
    }
  };

  // Handle Reject/Hide photo
  const handleHide = async (photo) => {
    setIsActionInProgress(true);
    try {
      await adminService.reviewGalleryPhoto(photo.id, { status: 'hidden' });
      showToast('Photo hidden from public view.', 'success');
      queryClient.invalidateQueries({ queryKey: ['public-gallery-carousel'] });
      loadData();
    } catch (err) {
      showToast(err.message || 'Failed to hide photo.', 'error');
    } finally {
      setIsActionInProgress(false);
    }
  };

  // Toggle Featured
  const handleToggleFeatured = async (photo) => {
    const nextFeatured = !photo.featured;
    try {
      await adminService.togglePhotoFeatured(photo.id, nextFeatured);
      showToast(nextFeatured ? 'Photo starred as Featured Moment!' : 'Removed from Featured.', 'success');
      queryClient.invalidateQueries({ queryKey: ['public-gallery-carousel'] });
      setPhotos((prev) =>
        prev.map((p) => (p.id === photo.id ? { ...p, featured: nextFeatured } : p))
      );
    } catch (err) {
      showToast(err.message || 'Failed to update featured status.', 'error');
    }
  };

  // Handle Delete photo
  const handleDelete = async (photo) => {
    setIsActionInProgress(true);
    try {
      await adminService.deleteGalleryPhoto(photo.id, photo.storage_path);
      showToast('Photo permanently deleted.', 'success');
      queryClient.invalidateQueries({ queryKey: ['public-gallery-carousel'] });
      loadData();
    } catch (err) {
      showToast(err.message || 'Failed to delete photo.', 'error');
    } finally {
      setIsActionInProgress(false);
    }
  };

  // Resolve removal request
  const handleResolveRemoval = async (request, action) => {
    setIsActionInProgress(true);
    try {
      await adminService.resolveRemovalRequest(request.id, request.photo_id, action);
      showToast(
        action === 'delete'
          ? 'Photo removed and request marked resolved.'
          : 'Photo restored to approved status.',
        'success'
      );
      queryClient.invalidateQueries({ queryKey: ['public-gallery-carousel'] });
      loadData();
    } catch (err) {
      showToast(err.message || 'Failed to resolve request.', 'error');
    } finally {
      setIsActionInProgress(false);
    }
  };

  // Formatted storage MB/GB
  const formatMB = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  const isStorageCritical = storageUsage.usagePct >= 80;

  // Options for periods filter
  const periodOptions = useMemo(() => {
    const opts = [{ value: 'all', label: 'All Academic Years' }];
    periodsData.forEach((p) => {
      opts.push({ value: p.period, label: `AY ${p.period} (${p.photo_count})` });
    });
    return opts;
  }, [periodsData]);

  // Options for events filter
  const eventSelectOptions = useMemo(() => {
    const opts = [{ value: 'all', label: 'All Campus Events' }];
    events.forEach((e) => {
      opts.push({ value: e.id, label: e.title });
    });
    return opts;
  }, [events]);

  const pendingCount = photos.filter((p) => p.status === 'pending').length;
  const removalCount = removalRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Top Header & Storage Quota Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-1 self-center">
          <h3 className="text-base font-bold text-ink">Public Gallery Media Archive</h3>
          <p className="text-xs text-muted">
            Upload institutional moments (auto-approved), review student and coordinator uploads, manage featured spotlight media, and process removal notices.
          </p>
        </div>

        {/* 1 GB Storage Quota Card with >= 80% warning */}
        <Card className="p-4 border-line bg-surface space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted flex items-center gap-1.5 uppercase tracking-wider">
              <HardDrive className="w-3.5 h-3.5 text-primary" /> Storage Usage
            </span>
            <Badge
              variant={isStorageCritical ? 'danger' : 'info'}
              size="sm"
              className="text-[12px] font-bold"
            >
              {storageUsage.usagePct.toFixed(1)}% of 1 GB
            </Badge>
          </div>

          <div className="w-full h-2 rounded-full bg-surface-2 overflow-hidden border border-line">
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                isStorageCritical ? 'bg-danger' : 'bg-primary'
              }`}
              style={{ width: `${Math.min(100, storageUsage.usagePct)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[12px] text-muted">
            <span>{formatMB(storageUsage.usedBytes)} used</span>
            <span>1,024 MB Limit</span>
          </div>

          {isStorageCritical && (
            <div className="p-2 rounded-lg bg-danger-soft border border-danger/30 text-danger text-[12px] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Storage quota exceeded 80%. Delete old or duplicate media.</span>
            </div>
          )}
        </Card>
      </div>

      {/* Multi-File WebP Drag & Drop Upload Panel */}
      <AdminGalleryUploadPanel
        events={events}
        currentUserId={currentUser?.id}
        onUploadComplete={loadData}
      />

      {/* Navigation Subtabs & Filters Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-line pt-2">
        <AppSegmented
          options={[
            { value: 'approved', label: 'Approved Moments' },
            {
              value: 'pending',
              label: pendingCount > 0 ? `Pending (${pendingCount})` : 'Pending Approval',
            },
            {
              value: 'removal',
              label: removalCount > 0 ? `Removal Requests (${removalCount})` : 'Removal Requests',
            },
            { value: 'all', label: 'All Photos' },
          ]}
          value={subTab}
          onChange={setSubTab}
          size="md"
        />

        {subTab !== 'removal' && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-48">
              <AppSelect
                value={selectedPeriod}
                onChange={(e, val) => setSelectedPeriod(val !== undefined ? val : (e?.target?.value ?? e))}
                options={periodOptions}
                aria-label="Filter by academic year"
              />
            </div>
            <div className="w-48">
              <AppSelect
                value={selectedEventId}
                onChange={(e, val) => setSelectedEventId(val !== undefined ? val : (e?.target?.value ?? e))}
                options={eventSelectOptions}
                aria-label="Filter by campus event"
              />
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={loadData}
              aria-label="Refresh media list"
            >
              Refresh
            </Button>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <Spinner size="lg" />
          <p className="text-xs text-muted">Retrieving institutional media items...</p>
        </div>
      ) : subTab === 'removal' ? (
        /* Removal Requests Tab */
        removalRequests.length === 0 ? (
          <EmptyState
            icon={Flag}
            title="No Removal Requests"
            description="There are currently no active photo removal or privacy concerns submitted."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {removalRequests.map((req) => (
              <Card key={req.id} className="p-4 border-line bg-surface space-y-3 flex flex-col justify-between shadow-xs">
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    {req.gallery_photos?.storage_path ? (
                      <img
                        src={req.gallery_photos.storage_path}
                        alt="Flagged moment"
                        className="w-20 h-20 rounded-lg object-cover border border-line shrink-0 bg-surface-2"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-lg bg-surface-2 border border-line flex items-center justify-center shrink-0">
                        <ImageIcon className="w-6 h-6 text-muted" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <Badge variant="warning" size="sm" className="uppercase font-bold text-[12px]">
                          Under Review
                        </Badge>
                        <span className="text-[12px] text-muted">
                          {new Date(req.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-ink">
                        Reason: &quot;{req.reason}&quot;
                      </p>
                      {req.contact_email && (
                        <p className="text-[12px] text-muted">
                          Contact: <a href={`mailto:${req.contact_email}`} className="text-primary hover:underline">{req.contact_email}</a>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-line">
                  <Button
                    variant="primary"
                    size="sm"
                    icon={RotateCcw}
                    onClick={() => handleResolveRemoval(req, 'restore')}
                    disabled={isActionInProgress}
                    className="flex-1 text-xs"
                  >
                    Restore (Keep Live)
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    icon={Trash2}
                    onClick={() => handleResolveRemoval(req, 'delete')}
                    disabled={isActionInProgress}
                    className="flex-1 text-xs"
                  >
                    Delete Photo
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : photos.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title="No Media Found"
          description={`No moments match the active filter criteria.`}
        />
      ) : (
        /* Photo Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {photos.map((photo) => (
            <Card key={photo.id} className="overflow-hidden border-line bg-surface flex flex-col justify-between shadow-xs">
              <div className="space-y-3">
                <div className="relative aspect-video w-full bg-surface-2 overflow-hidden border-b border-line">
                  <img
                    src={photo.storage_path}
                    alt={photo.caption || photo.events?.title || 'Event Moment'}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />

                  {/* Top Badges */}
                  <div className="absolute top-2 left-2 flex items-center gap-1.5">
                    <Badge
                      variant={
                        photo.status === 'approved'
                          ? 'success'
                          : photo.status === 'under_review'
                          ? 'danger'
                          : photo.status === 'hidden'
                          ? 'danger'
                          : 'warning'
                      }
                      size="sm"
                      className="uppercase font-bold text-[12px] shadow-xs"
                    >
                      {photo.status === 'under_review' ? 'Under Review' : photo.status}
                    </Badge>
                  </div>

                  {/* Star to Feature Button */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleToggleFeatured(photo)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleToggleFeatured(photo);
                      }
                    }}
                    className={`absolute top-2 right-2 p-1.5 rounded-full backdrop-blur-sm cursor-pointer transition-all shadow-xs ${
                      photo.featured
                        ? 'bg-amber-400 text-slate-900 border border-amber-300'
                        : 'bg-surface/85 text-muted hover:text-ink border border-line'
                    }`}
                    aria-label={photo.featured ? 'Unstar featured moment' : 'Star as featured moment'}
                    title={photo.featured ? 'Featured in moments carousel' : 'Star to feature'}
                  >
                    <Star className="w-3.5 h-3.5" fill={photo.featured ? 'currentColor' : 'none'} />
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <h4 className="text-sm font-bold text-ink line-clamp-1">
                    {photo.events?.title || photo.title || 'Campus Moment'}
                  </h4>
                  {photo.caption && (
                    <p className="text-xs text-muted italic line-clamp-2">
                      &quot;{photo.caption}&quot;
                    </p>
                  )}
                  <div className="text-[12px] text-muted pt-1 flex items-center justify-between">
                    <span>By: {photo.profiles?.name || 'Institutional Media'}</span>
                    <span>
                      {new Date(photo.created_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="p-4 pt-0 flex items-center gap-2">
                {photo.status !== 'approved' && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={CheckCircle2}
                    onClick={() => handleApprove(photo)}
                    disabled={isActionInProgress}
                    className="flex-1 text-xs"
                  >
                    Approve
                  </Button>
                )}
                {photo.status === 'approved' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={XCircle}
                    onClick={() => handleHide(photo)}
                    disabled={isActionInProgress}
                    className="flex-1 text-xs text-muted hover:text-ink"
                  >
                    Hide
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  onClick={() => handleDelete(photo)}
                  disabled={isActionInProgress}
                  className="text-xs text-muted hover:text-danger"
                  aria-label="Delete photo"
                />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
