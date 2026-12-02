import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, Nfc, QrCode as QrIcon } from 'lucide-react';
import { copyTextReliably } from '../lib/api';
import { navigate } from '../lib/router';

interface QrCodePanelProps {
  businessName: string;
  slug: string;
  publicUrl: string;
  active: boolean;
}

export function QrCodePanel({ businessName, slug, publicUrl, active }: QrCodePanelProps) {
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string>('');
  const [copiedMode, setCopiedMode] = useState<'none' | 'link' | 'nfc'>('none');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setQrError('');

    QRCode.toDataURL(publicUrl, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#101827',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setPreviewDataUrl(url);
      })
      .catch((err) => {
        if (!cancelled) {
          setQrError(err instanceof Error ? err.message : 'Unable to generate QR code.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [publicUrl]);

  const handleCopy = async (mode: 'link' | 'nfc') => {
    const ok = await copyTextReliably(publicUrl);
    if (ok) {
      setCopiedMode(mode);
      window.setTimeout(() => setCopiedMode('none'), 2400);
    }
  };

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const highResQr = await QRCode.toDataURL(publicUrl, {
        width: 1024,
        margin: 3,
        errorCorrectionLevel: 'H',
        color: {
          dark: '#101827',
          light: '#FFFFFF',
        },
      });
      const link = document.createElement('a');
      link.href = highResQr;
      link.download = `tapnexx-qr-${slug}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  const handlePreview = () => {
    navigate(`/r/${slug}?preview=1`);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-[#101827]">QR Code & NFC Link</h3>
          <p className="text-sm text-[#4C586B] mt-0.5">
            Both QR printouts and NFC cards encode the exact same permanent link.
          </p>
        </div>
        <QrIcon className="w-5 h-5 text-[#8793A5] shrink-0" />
      </div>

      {/* Permanent URL Box */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-[#4C586B]">Permanent Customer URL</label>
        <div className="flex items-center gap-2 bg-[#F5F7FA] border border-slate-200 rounded-lg px-3 py-2.5">
          <code className="text-xs sm:text-sm font-mono text-[#101827] truncate flex-1 select-all">
            {publicUrl}
          </code>
          <button
            type="button"
            onClick={() => handleCopy('link')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white border border-slate-200 text-[#101827] hover:border-[#35C6D9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedMode === 'link' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#4C586B]" />
                Copy Link
              </>
            )}
          </button>
        </div>
        <p className="text-xs text-[#8793A5]">
          This link never changes when you edit the business name or Google Review destination.
        </p>
      </div>

      {/* Scannable QR Preview */}
      <div className="flex flex-col sm:flex-row items-center gap-6 pt-2 border-t border-slate-100">
        <div className="bg-white border border-slate-200 rounded-xl p-3 shrink-0">
          {qrError ? (
            <div className="w-44 h-44 flex items-center justify-center text-xs text-red-600 text-center p-3">
              {qrError}
            </div>
          ) : previewDataUrl ? (
            <img
              src={previewDataUrl}
              alt={`Scannable QR code for ${businessName}`}
              className="w-44 h-44 block"
            />
          ) : (
            <div className="w-44 h-44 bg-[#F5F7FA] rounded-lg animate-pulse" />
          )}
        </div>

        <div className="flex-1 w-full space-y-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={downloading || !previewDataUrl}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#35C6D9]" />
            {downloading ? 'Preparing PNG...' : 'Download QR Code (PNG)'}
          </button>

          <button
            type="button"
            onClick={() => handleCopy('nfc')}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#F5F7FA] hover:bg-slate-200/70 border border-slate-200 text-[#101827] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedMode === 'nfc' ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                NFC Link Copied to Clipboard
              </>
            ) : (
              <>
                <Nfc className="w-4 h-4 text-[#0E8A9B]" />
                Copy Link for NFC Programming
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePreview}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-white hover:bg-[#F5F7FA] border border-slate-200 text-[#101827] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ExternalLink className="w-4 h-4 text-[#4C586B]" />
            Preview Customer Page
          </button>
        </div>
      </div>

      {/* Honest NFC Guidance */}
      <div className="text-xs text-[#4C586B] bg-[#F5F7FA] rounded-lg p-3.5 leading-relaxed">
        <span className="font-semibold text-[#101827]">NFC Card Setup:</span> Copy the link above
        and write it as a standard URL/URI record onto any NTAG213, NTAG215, or NTAG216 card using
        an NFC writer app (such as NFC Tools on iPhone or Android).
        {!active && (
          <span className="block mt-1.5 text-amber-700 font-medium">
            Note: This business is currently inactive. Scanning the QR or NFC card will display an
            unavailable notice until reactivated.
          </span>
        )}
      </div>
    </div>
  );
}
