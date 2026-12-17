'use client';

import React, { useState, useRef } from 'react';
import { displayFileName } from '@/lib/purchase-files';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { createClient } from '@/lib/supabase/client';
import { Upload, X, File, Loader2, Download, Info, ShieldCheck, AlertTriangle } from 'lucide-react';
import { formatLabel } from '@/lib/embroidery';
import Link from 'next/link';

interface FileItem {
  id: string;
  url: string;
  fileName: string;
  fileSize?: number;
  file?: File;
  uploading?: boolean;
  /** .zip safety check: running, passed (with what's inside), or not run yet */
  scan?: { state: 'checking' } | { state: 'ok'; formats: string[]; hasPdf: boolean; fileCount: number } | { state: 'unchecked' };
}

const isZip = (name: string) => name.toLowerCase().endsWith('.zip');
const isPdfFile = (f: { type?: string; name: string }) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');

interface DigitalFileUploadProps {
  value?: string[]; // Array of file paths in storage
  onChange: (paths: string[]) => void;
  userId: string;
  maxFiles?: number;
  maxFileSizeMB?: number;
  /** Embroidery listings get embroidery-specific wording. */
  craft?: string;
  /** Formats found inside uploaded zips (to fill in the listing details). */
  onFormatsDetected?: (formats: string[]) => void;
  /** True while files are uploading or being checked (block saving). */
  onBusyChange?: (busy: boolean) => void;
}

export function DigitalFileUpload({
  value = [],
  onChange,
  userId,
  maxFiles = 10,
  maxFileSizeMB = 50,
  craft,
  onFormatsDetected,
  onBusyChange,
}: DigitalFileUploadProps) {
  const embroidery = craft === 'embroidery';
  const [rejected, setRejected] = useState<{ name: string; issues: string[] }[]>([]);
  const [files, setFiles] = useState<FileItem[]>(
    value.map((path, index) => ({
      id: `existing-${index}`,
      url: path,
      fileName: displayFileName(path, index),
    }))
  );
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Busy while anything is uploading or being checked.
  const busy = files.some(f => f.uploading || f.scan?.state === 'checking');
  React.useEffect(() => {
    onBusyChange?.(busy);
  }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps

  // Existing zips (editing a listing): load their check results.
  React.useEffect(() => {
    const zips = value.filter(isZip);
    if (zips.length === 0) return;
    createClient()
      .from('product_file_scans')
      .select('path, ok, formats, has_pdf, file_count')
      .in('path', zips)
      .then(({ data }) => {
        const byPath = new Map((data ?? []).map(r => [r.path, r]));
        setFiles(prev =>
          prev.map(f => {
            if (!isZip(f.url)) return f;
            const r = byPath.get(f.url);
            return {
              ...f,
              scan: r?.ok
                ? { state: 'ok', formats: r.formats ?? [], hasPdf: !!r.has_pdf, fileCount: r.file_count ?? 0 }
                : { state: 'unchecked' },
            };
          })
        );
        const found = (data ?? []).filter(r => r.ok).flatMap(r => r.formats ?? []);
        if (found.length) onFormatsDetected?.(found);
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const checkZip = async (itemId: string, path: string, name: string) => {
    setFiles(prev => prev.map(f => (f.id === itemId ? { ...f, scan: { state: 'checking' } } : f)));
    let result: { ok?: boolean; issues?: string[]; formats?: string[]; hasPdf?: boolean; fileCount?: number; error?: string } = {};
    try {
      const res = await fetch('/api/listings/scan-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path }),
      });
      result = await res.json().catch(() => ({}));
      if (!res.ok && !result.issues) result = { ok: false, issues: [result.error || 'We couldn’t check this file. Please try again.'] };
    } catch {
      result = { ok: false, issues: ['We couldn’t check this file. Please try again.'] };
    }
    if (result.ok) {
      setFiles(prev =>
        prev.map(f =>
          f.id === itemId
            ? { ...f, scan: { state: 'ok', formats: result.formats ?? [], hasPdf: !!result.hasPdf, fileCount: result.fileCount ?? 0 } }
            : f
        )
      );
      if (result.formats?.length) onFormatsDetected?.(result.formats);
    } else {
      // The server already deleted it; drop it from the list and say why.
      setFiles(prev => prev.filter(f => f.id !== itemId));
      setRejected(prev => [...prev, { name, issues: result.issues ?? ['This file didn’t pass the safety check.'] }]);
    }
  };

  const updateFiles = (newFiles: FileItem[]) => {
    setFiles(newFiles);
    // Return storage paths (not public URLs since bucket is private)
    onChange(newFiles.map(f => f.url).filter(Boolean));
  };

  // Sync files state with parent onChange callback
  React.useEffect(() => {
    onChange(files.map(f => f.url).filter(Boolean));
  }, [files]); // eslint-disable-line react-hooks/exhaustive-deps

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    const iconClass = 'h-5 w-5 text-muted-foreground';

    if (['pdf'].includes(ext || '')) {
      return <File className={`${iconClass} text-red-500`} />;
    }
    if (['zip', 'rar', '7z'].includes(ext || '')) {
      return <File className={`${iconClass} text-yellow-500`} />;
    }
    if (['doc', 'docx'].includes(ext || '')) {
      return <File className={`${iconClass} text-blue-500`} />;
    }
    return <File className={iconClass} />;
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    // Check if adding these files would exceed max
    if (files.length + selectedFiles.length > maxFiles) {
      alert(`You can only upload up to ${maxFiles} files.`);
      return;
    }

    // PDFs, and .zip files (checked for safety right after upload)
    setRejected([]);
    for (const file of selectedFiles) {
      if (!isPdfFile(file) && !isZip(file.name)) {
        alert(`${file.name} isn’t a PDF or .zip file. Upload PDFs, or put other files (like embroidery formats) in a .zip.`);
        return;
      }

      const maxSizeBytes = maxFileSizeMB * 1024 * 1024;
      if (file.size > maxSizeBytes) {
        alert(`${file.name} is too large. Maximum file size is ${maxFileSizeMB}MB.`);
        return;
      }
    }

    // Create preview items
    const newItems: FileItem[] = selectedFiles.map((file, index) => ({
      id: `new-${Date.now()}-${index}`,
      url: '',
      fileName: file.name,
      fileSize: file.size,
      file,
      uploading: true,
    }));

    // Add new items to state
    setFiles(prevFiles => [...prevFiles, ...newItems]);

    // Upload each file
    for (let i = 0; i < newItems.length; i++) {
      const item = newItems[i];
      if (!item.file) continue;

      try {
        console.log(`Uploading file ${i + 1}/${newItems.length}: ${item.fileName}`);

        const storagePath = await uploadFile(item.file, item.id);

        if (!storagePath) {
          throw new Error('Upload failed: No path returned');
        }

        // Update item with final path
        setFiles(prevFiles => {
          const finalIndex = prevFiles.findIndex(f => f.id === item.id);
          if (finalIndex === -1) {
            console.warn('Item not found after upload:', item.id);
            return prevFiles;
          }

          const updated = [...prevFiles];
          updated[finalIndex] = {
            ...updated[finalIndex],
            url: storagePath,
            uploading: false,
            file: undefined,
          };
          return updated;
        });
        if (isZip(item.fileName)) await checkZip(item.id, storagePath, item.fileName);
      } catch (error) {
        console.error('Error uploading file:', error);
        // Remove failed item and show error
        setFiles(prevFiles => {
          return prevFiles.filter(f => f.id !== item.id);
        });
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        alert(`Failed to upload ${item.fileName}: ${errorMsg}`);
      }
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const uploadFile = async (file: File, itemId: string): Promise<string | null> => {
    try {
      const supabase = createClient();

      // Generate unique filename preserving original extension
      const fileExt = file.name.split('.').pop() || 'file';
      const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_').substring(0, 100); // Limit filename length
      const fileName = `${userId}/${Date.now()}-${Math.random().toString(36).substring(7)}-${sanitizedFileName}`;

      console.log('Uploading file:', fileName, 'Size:', file.size, 'Type:', file.type);

      // Upload file to product-files bucket (private)
      const { data, error } = await supabase.storage.from('product-files').upload(fileName, file, {
        cacheControl: '3600',
        upsert: false,
      });

      if (error) {
        console.error('Upload error:', error);
        // Check if it's a duplicate file error
        if (error.message?.includes('already exists') || error.message?.includes('duplicate')) {
          // Try with a different filename
          const retryFileName = `${userId}/${Date.now()}-${Math.random().toString(36).substring(7)}-retry-${sanitizedFileName}`;
          console.log('Retrying upload with filename:', retryFileName);
          const { data: retryData, error: retryError } = await supabase.storage
            .from('product-files')
            .upload(retryFileName, file, {
              cacheControl: '3600',
              upsert: false,
            });

          if (retryError) {
            throw retryError;
          }

          return retryData.path;
        }
        throw error;
      }

      if (!data) {
        throw new Error('Upload succeeded but no data returned');
      }

      console.log('Upload successful, path:', data.path);
      return data.path; // Return storage path, not public URL (bucket is private)
    } catch (error) {
      console.error('Upload error:', error);
      throw error;
    }
  };

  const handleRemove = async (id: string, storagePath: string) => {
    // If it's an existing file (has storage path), delete it from storage
    if (storagePath && !storagePath.startsWith('blob:')) {
      try {
        const supabase = createClient();
        const { error } = await supabase.storage.from('product-files').remove([storagePath]);

        if (error) {
          console.error('Error deleting file from storage:', error);
          // Continue to remove from UI anyway
        }
      } catch (error) {
        console.error('Error deleting file:', error);
      }
    }

    setFiles(prevFiles => prevFiles.filter(f => f.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Label>
            Digital Files ({files.length}/{maxFiles}) <span className="text-red-500">*</span>
          </Label>
          <Link
            href="/marketplace/watermarking-info"
            target="_blank"
            className="text-muted-foreground hover:text-primary transition-colors"
            title="Learn about file delivery and watermarking"
          >
            <Info className="h-4 w-4" />
          </Link>
        </div>
        {files.length < maxFiles && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            <Upload className="h-4 w-4 mr-2" />
            Add Files
          </Button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf,.zip,application/zip"
        onChange={handleFileSelect}
        className="hidden"
        disabled={uploading || files.length >= maxFiles}
      />

      {files.length > 0 ? (
        <div className="space-y-2">
          {files.map(item => (
            <div
              key={item.id}
              className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                {getFileIcon(item.fileName)}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{item.fileName}</p>
                  {item.fileSize && !item.scan && (
                    <p className="text-xs text-muted-foreground">{formatFileSize(item.fileSize)}</p>
                  )}
                  {item.scan?.state === 'checking' && (
                    <p className="text-xs text-muted-foreground">Checking the zip for safety…</p>
                  )}
                  {item.scan?.state === 'ok' && (
                    <p className="flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        Checked · {item.scan.fileCount} {item.scan.fileCount === 1 ? 'file' : 'files'}
                        {item.scan.formats.length ? ` · ${item.scan.formats.map(formatLabel).join(', ')}` : ''}
                        {item.scan.hasPdf ? ' · PDF' : ''}
                      </span>
                    </p>
                  )}
                  {item.scan?.state === 'unchecked' && (
                    <p className="text-xs text-red-600">Not checked yet. Remove it and upload it again.</p>
                  )}
                </div>
                {(item.uploading || item.scan?.state === 'checking') && (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRemove(item.id, item.url)}
                disabled={item.uploading || item.scan?.state === 'checking'}
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <div
          className="border-2 border-dashed rounded-lg p-12 text-center cursor-pointer hover:border-primary transition-colors"
          onClick={() => fileInputRef.current?.click()}
        >
          <File className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-sm text-muted-foreground mb-2">
            {embroidery ? 'Click to upload your design .zip' : 'Click to upload your pattern files'}
          </p>
          <p className="text-xs text-muted-foreground">
            {embroidery
              ? 'A .zip with your machine formats (PES, DST, JEF…) and any PDF instructions or color chart'
              : 'PDFs, or a .zip if you have several files'}
            , up to {maxFileSizeMB} MB each
          </p>
          <p className="text-xs text-red-500 font-medium mt-1">At least one file is required</p>
          <p className="text-xs text-muted-foreground mt-1">
            These files will be available for download after purchase
          </p>
        </div>
      )}

      {rejected.map((r, i) => (
        <div key={i} className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-medium">“{r.name}” wasn’t added</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
              {r.issues.slice(0, 5).map((issue, j) => (
                <li key={j}>{issue}</li>
              ))}
            </ul>
          </div>
        </div>
      ))}

      {files.some(f => isZip(f.url || f.fileName)) && (
        <p className="text-xs text-muted-foreground">
          Every .zip is checked before it can be listed: only embroidery formats, PDFs, images and text files are
          allowed inside, and nothing that can run on a computer. Zip files aren’t watermarked the way PDFs are.
        </p>
      )}

      {files.length > 0 && files.length < maxFiles && (
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="w-full"
        >
          <Upload className="h-4 w-4 mr-2" />
          Add More Files
        </Button>
      )}
    </div>
  );
}
