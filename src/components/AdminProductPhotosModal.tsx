import React, { useEffect, useState } from 'react';
import { Camera, ImagePlus, Link2, RefreshCw, Star, Trash2, X } from 'lucide-react';
import { Product, ProductPhoto } from '../types';
import {
  addProductPhoto,
  deleteProductPhoto,
  fetchProductPhotos,
  replaceProductPhoto,
  setPrimaryProductPhoto,
} from '../lib/storeApi';
import { compressImageFile } from '../lib/utils';
import { SafeImage } from './SafeImage';

interface AdminProductPhotosModalProps {
  product: Product | null;
  actorUid: string;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

export const AdminProductPhotosModal: React.FC<AdminProductPhotosModalProps> = ({
  product,
  actorUid,
  onClose,
  onUpdated,
}) => {
  const [photos, setPhotos] = useState<ProductPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    if (!product) return;
    setLoading(true);
    try {
      const list = await fetchProductPhotos(product.id);
      setPhotos(list);
    } catch {
      setError('Impossible de charger les photos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setError('');
    setNotice('');
    void load();
  }, [product?.id]);

  if (!product) return null;

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const files = Array.from(fileList).slice(0, 8);
      for (let i = 0; i < files.length; i++) {
        const compressed = await compressImageFile(files[i], 960, 240000);
        const makePrimary = photos.length === 0 && i === 0;
        await addProductPhoto(
          product.id,
          compressed,
          `${product.name} — photo ${photos.length + i + 1}`,
          photos.length + i,
          makePrimary,
          actorUid,
        );
      }
      await load();
      await onUpdated();
      setNotice(`${files.length} photo${files.length > 1 ? 's ajoutées' : ' ajoutée'} avec succès.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'importation.");
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleAddUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = urlInput.trim();
    if (!clean) return;
    setBusy(true);
    setError('');
    try {
      await addProductPhoto(
        product.id,
        clean,
        `${product.name} — photo ${photos.length + 1}`,
        photos.length,
        photos.length === 0,
        actorUid,
      );
      setUrlInput('');
      await load();
      await onUpdated();
      setNotice('Photo ajoutée.');
    } catch {
      setError("Impossible d'ajouter ce lien image.");
    } finally {
      setBusy(false);
    }
  };

  const handleReplace = async (photo: ProductPhoto, file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const compressed = await compressImageFile(file, 960, 240000);
      await replaceProductPhoto(photo, compressed);
      await load();
      await onUpdated();
      setNotice('Photo remplacée.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de remplacement.');
    } finally {
      setBusy(false);
    }
  };

  const handleSetPrimary = async (photoId: string) => {
    setBusy(true);
    setError('');
    try {
      await setPrimaryProductPhoto(product.id, photoId, photos);
      await load();
      await onUpdated();
      setNotice('Photo principale mise à jour.');
    } catch {
      setError('Impossible de définir la photo principale.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (photo: ProductPhoto) => {
    setBusy(true);
    setError('');
    try {
      const remaining = photos.filter((p) => p.id !== photo.id);
      await deleteProductPhoto(photo, remaining);
      await load();
      await onUpdated();
      setNotice('Photo supprimée.');
    } catch {
      setError('Impossible de supprimer la photo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#18171D] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/8">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#B58ABD] mb-1">Galerie produit</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6F4F8]">
              {product.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 inline-flex items-center justify-center text-[#A39CA9] hover:text-[#F6F4F8] cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">{error}</div>
        )}
        {notice && (
          <div className="p-3 bg-[#B58ABD]/12 border border-[#B58ABD]/40 text-xs text-[#F6F4F8]">{notice}</div>
        )}

        {/* Camera & Gallery Upload Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center justify-center gap-2.5 px-4 py-3.5 bg-[#B58ABD] text-[#100F13] font-semibold text-xs hover:bg-[#C8A2CF] transition-colors cursor-pointer">
            <Camera className="w-4 h-4" />
            Prendre une photo (Caméra)
            <input
              type="file"
              accept="image/*"
              capture="environment"
              disabled={busy}
              onChange={handleFilesSelected}
              className="hidden"
            />
          </label>

          <label className="flex items-center justify-center gap-2.5 px-4 py-3.5 bg-[#100F13] border border-[#B58ABD]/60 text-[#F6F4F8] font-semibold text-xs hover:bg-[#1F1D26] transition-colors cursor-pointer">
            <ImagePlus className="w-4 h-4 text-[#B58ABD]" />
            Importer depuis la galerie (Multiple)
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={busy}
              onChange={handleFilesSelected}
              className="hidden"
            />
          </label>
        </div>

        <form onSubmit={handleAddUrl} className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-[#A39CA9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Ou coller une URL d'image HTTPS..."
              className="w-full h-10 pl-10 pr-3 bg-[#100F13] border border-white/12 text-xs text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !urlInput.trim()}
            className="px-4 h-10 bg-[#100F13] border border-white/15 text-xs font-medium text-[#F6F4F8] hover:border-[#B58ABD] disabled:opacity-50 cursor-pointer"
          >
            Ajouter
          </button>
        </form>

        {/* Photo Grid */}
        {loading ? (
          <p className="text-xs text-[#A39CA9] py-6 text-center">Chargement des photos...</p>
        ) : photos.length === 0 ? (
          <p className="text-xs text-[#A39CA9] py-8 text-center border border-dashed border-white/12">
            Aucune photo enregistrée pour ce produit. Importez une image depuis votre téléphone ou ordinateur.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className={`bg-[#100F13] border overflow-hidden flex flex-col ${
                  photo.isPrimary ? 'border-[#B58ABD]' : 'border-white/10'
                }`}
              >
                <div className="aspect-[4/3] w-full bg-[#141319] overflow-hidden">
                  <SafeImage src={photo.url} alt={photo.alt} />
                </div>
                <div className="p-2.5 flex items-center justify-between gap-1 text-[11px]">
                  <button
                    type="button"
                    disabled={busy || photo.isPrimary}
                    onClick={() => void handleSetPrimary(photo.id)}
                    className={`inline-flex items-center gap-1 cursor-pointer ${
                      photo.isPrimary
                        ? 'text-[#B58ABD] font-semibold'
                        : 'text-[#A39CA9] hover:text-[#F6F4F8]'
                    }`}
                    title="Définir comme photo principale"
                  >
                    <Star className="w-3.5 h-3.5" fill={photo.isPrimary ? '#B58ABD' : 'none'} />
                    {photo.isPrimary ? 'Principale' : 'Définir'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <label
                      className="p-1 text-[#A39CA9] hover:text-[#F6F4F8] cursor-pointer"
                      title="Remplacer la photo"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <input
                        type="file"
                        accept="image/*"
                        disabled={busy}
                        onChange={(e) => void handleReplace(photo, e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(photo)}
                      className="p-1 text-[#A39CA9] hover:text-rose-400 cursor-pointer"
                      title="Supprimer la photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
