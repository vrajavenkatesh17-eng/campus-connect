import React, { useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { UploadCloud, Image as ImageIcon, CheckCircle2, AlertCircle, Star } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import Input from '../common/Input';
import AppSelect from '../app/AppSelect';
import { optimizeImageToWebP } from '../../utils/imageOptimizer';
import { computeFileSHA256 } from '../../utils/hashUtils';
import { adminService } from '../../services/adminService';
import { useToast } from '../../context/ToastContext';

export default function AdminGalleryUploadPanel({ events = [], currentUserId, onUploadComplete }) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  const [selectedEventId, setSelectedEventId] = useState('');
  const [caption, setCaption] = useState('');
  const [takenOnDate, setTakenOnDate] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploads, setUploads] = useState([]); // [{ id, name, progress, status, error }]

  const eventOptions = [
    { value: '', label: 'General Campus Moment (No specific event)' },
    ...events.map((e) => ({
      value: e.id,
      label: e.title,
    })),
  ];

  const processFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type?.startsWith('image/'));
    if (files.length === 0) {
      showToast('Please select valid image files (JPG, PNG, or WebP).', 'warning');
      return;
    }

    const batch = files.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      name: file.name,
      progress: 10,
      status: 'optimizing',
      error: null,
    }));

    setUploads((prev) => [...batch, ...prev]);

    let successCount = 0;
    let duplicateCount = 0;

    for (const item of batch) {
      try {
        // Step 1: Compute content hash to detect duplicates upfront
        setUploads((prev) =>
          prev.map((u) => (u.id === item.id ? { ...u, progress: 20, status: 'optimizing' } : u))
        );

        const contentHash = await computeFileSHA256(item.file);

        if (contentHash) {
          const isDup = await adminService.checkDuplicateHash(contentHash);
          if (isDup) {
            duplicateCount += 1;
            setUploads((prev) =>
              prev.map((u) =>
                u.id === item.id
                  ? { ...u, progress: 0, status: 'error', error: 'Already uploaded' }
                  : u
              )
            );
            continue;
          }
        }

        // Step 2: Client-side resize to max 1600px, WebP q0.82
        setUploads((prev) =>
          prev.map((u) => (u.id === item.id ? { ...u, progress: 45, status: 'optimizing' } : u))
        );

        const { file: optimizedFile } = await optimizeImageToWebP(item.file, {
          maxDimension: 1600,
          quality: 0.82,
        });

        // Step 3: Upload to storage and insert gallery_photos record
        setUploads((prev) =>
          prev.map((u) => (u.id === item.id ? { ...u, progress: 75, status: 'uploading' } : u))
        );

        await adminService.uploadGalleryPhoto({
          file: optimizedFile,
          eventId: selectedEventId || null,
          caption,
          uploadedBy: currentUserId,
          autoApprove: true,
          takenOn: takenOnDate || null,
          contentHash,
          featured: isFeatured,
        });

        successCount += 1;
        setUploads((prev) =>
          prev.map((u) => (u.id === item.id ? { ...u, progress: 100, status: 'done' } : u))
        );
      } catch (err) {
        setUploads((prev) =>
          prev.map((u) =>
            u.id === item.id
              ? { ...u, progress: 0, status: 'error', error: err.message || 'Upload failed' }
              : u
          )
        );
      }
    }

    if (successCount > 0) {
      showToast(
        `${successCount} photo${successCount > 1 ? 's' : ''} published to the public gallery!`,
        'success'
      );
      setCaption('');
      queryClient.invalidateQueries({ queryKey: ['public-gallery-carousel'] });
      queryClient.invalidateQueries({ queryKey: ['public-gallery-periods'] });
      if (onUploadComplete) onUploadComplete();
    }

    if (duplicateCount > 0) {
      showToast(`${duplicateCount} duplicate photo${duplicateCount > 1 ? 's' : ''} skipped (already uploaded).`, 'warning');
    }
  };

  return (
    <Card className="p-5 space-y-4 border-line bg-surface shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-ink flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-primary" />
            <span>Upload Official Moments (Auto-Approved)</span>
          </h4>
          <p className="text-xs text-muted mt-0.5">
            Multi-file drag-and-drop. Auto-resized to 1600px WebP (q=0.82) with SHA-256 duplicate detection.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <AppSelect
            label="Associated Event (Optional)"
            value={selectedEventId}
            onChange={(e, val) => setSelectedEventId(val !== undefined ? val : (e?.target?.value ?? e))}
            placeholder="Select event..."
            options={eventOptions}
          />
        </div>
        <div>
          <Input
            label="Caption (Optional)"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="e.g. Student Hackathon Project Presentation"
          />
        </div>
        <div>
          <Input
            label="Photo Date (If no event selected)"
            type="date"
            value={takenOnDate}
            onChange={(e) => setTakenOnDate(e.target.value)}
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-ink select-none">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="w-4 h-4 rounded text-primary focus:ring-primary/20 border-line"
          />
          <Star className={`w-3.5 h-3.5 ${isFeatured ? 'text-amber-500 fill-amber-500' : 'text-muted'}`} />
          <span>Star as Featured Moment (Shown first in carousel)</span>
        </label>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          processFiles(e.dataTransfer.files);
        }}
        className={`rounded-[16px] border-2 border-dashed p-6 text-center transition-colors ${
          isDragging
            ? 'border-primary bg-primary-soft/40'
            : 'border-line bg-surface-2/40 hover:border-primary/50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            processFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="flex flex-col items-center gap-2">
          <div className="w-10 h-10 rounded-full bg-primary-soft text-primary flex items-center justify-center">
            <UploadCloud className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-ink">
            Drag & drop official moments here
          </p>
          <p className="text-xs text-muted">
            Supports batch JPG, PNG, and WebP files. Duplicates are blocked automatically.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="mt-1 text-xs"
          >
            Browse Files
          </Button>
        </div>
      </div>

      {/* Upload Progress List */}
      {uploads.length > 0 && (
        <div className="space-y-2 pt-2">
          {uploads.slice(0, 6).map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-line bg-surface-2/50 text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink truncate">{u.name}</p>
                <div className="w-full h-1.5 rounded-full bg-line mt-1 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      u.status === 'error' ? 'bg-danger' : 'bg-primary'
                    }`}
                    style={{ width: `${u.progress}%` }}
                  />
                </div>
              </div>
              <div className="shrink-0 flex items-center gap-1.5">
                {u.status === 'done' && (
                  <span className="text-success font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Published
                  </span>
                )}
                {u.status === 'error' && (
                  <span className="text-danger font-semibold flex items-center gap-1" title={u.error}>
                    <AlertCircle className="w-3.5 h-3.5" /> {u.error || 'Failed'}
                  </span>
                )}
                {(u.status === 'optimizing' || u.status === 'uploading') && (
                  <span className="text-muted capitalize">{u.status} ({u.progress}%)</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
