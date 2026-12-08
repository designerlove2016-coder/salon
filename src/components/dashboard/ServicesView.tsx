import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
  Clock,
  Check,
  ImagePlus,
  Upload,
} from 'lucide-react';
import type {
  Language,
  ServiceCategory,
  ServiceImageAsset,
  ServiceItem,
  StaffMember,
} from '../../types/salon';
import { UI_COPY } from '../../i18n/translations';
import { GENERATED_IMAGES } from '../../data/demoData';
import { LuxImage } from '../shared/LuxImage';
import { api } from '../../services/api';

interface ServicesViewProps {
  lang: Language;
  services: ServiceItem[];
  categories: ServiceCategory[];
  staff: StaffMember[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onAddService: (srv: ServiceItem) => void;
  onUpdateService: (srv: ServiceItem) => void;
  onDeleteService: (id: string) => void;
  onAddCategory: (cat: ServiceCategory) => void;
}

const IMAGE_PRESETS = [
  { label: { ar: 'العناية بالشعر', en: 'Hair Ritual' }, url: GENERATED_IMAGES.hair },
  { label: { ar: 'العناية بالبشرة', en: 'Skincare Facial' }, url: GENERATED_IMAGES.skincare },
  { label: { ar: 'العناية بالأظافر', en: 'Nail Artistry' }, url: GENERATED_IMAGES.nails },
  { label: { ar: 'المساج والأحجار', en: 'Spa Massage' }, url: GENERATED_IMAGES.spa },
  { label: { ar: 'المكياج الفاخر', en: 'Bridal Makeup' }, url: GENERATED_IMAGES.makeup },
  { label: { ar: 'أجواء الصالون', en: 'Salon Sanctuary' }, url: GENERATED_IMAGES.hero },
  { label: { ar: 'تصميم نباتي للعناية بالجسم', en: 'Botanical Body Art' }, url: 'editorial:botanical_body' },
];

export const ServicesView: React.FC<ServicesViewProps> = ({
  lang,
  services,
  categories,
  staff,
  canCreate,
  canEdit,
  canDelete,
  onAddService,
  onUpdateService,
  onDeleteService,
  onAddCategory,
}) => {
  const t = UI_COPY[lang];
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [previewService, setPreviewService] = useState<ServiceItem | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCatAr, setNewCatAr] = useState('');
  const [newCatEn, setNewCatEn] = useState('');

  // Form states for service editor
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formCategory, setFormCategory] = useState(categories[0]?.id || '');
  const [formPrice, setFormPrice] = useState(350);
  const [formDiscount, setFormDiscount] = useState<string>('');
  const [formDuration, setFormDuration] = useState(60);
  const [formMainImage, setFormMainImage] = useState(GENERATED_IMAGES.skincare);
  const [formGallery, setFormGallery] = useState<ServiceImageAsset[]>([]);
  const [formStaffIds, setFormStaffIds] = useState<string[]>([]);
  const [formPublished, setFormPublished] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleRealImageUpload = async (file: File | undefined, target: 'main' | 'gallery') => {
    if (!file) return;
    setUploadError('');
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await api.uploadImageBase64(file.name, dataUrl);
      if (target === 'main') {
        setFormMainImage(res.url);
      } else {
        setFormGallery((prev) => [
          ...prev,
          {
            id: `gal-${Date.now()}`,
            url: res.url,
            caption: { ar: file.name.slice(0, 40), en: file.name.slice(0, 40) },
          },
        ]);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload rejected');
    } finally {
      setUploadingImage(false);
    }
  };

  const specialists = staff.filter((s) => s.specialties.length > 0);

  const visibleServices = services.filter((srv) => {
    if (selectedCat !== 'all' && srv.categoryId !== selectedCat) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        srv.name.ar.toLowerCase().includes(q) ||
        srv.name.en.toLowerCase().includes(q) ||
        srv.description.ar.toLowerCase().includes(q) ||
        srv.description.en.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openEditor = (srv?: ServiceItem) => {
    if (srv) {
      setEditingService(srv);
      setFormName(srv.name[lang]);
      setFormDesc(srv.description[lang]);
      setFormCategory(srv.categoryId);
      setFormPrice(srv.price);
      setFormDiscount(srv.discountedPrice ? String(srv.discountedPrice) : '');
      setFormDuration(srv.durationMinutes);
      setFormMainImage(srv.mainImage);
      setFormGallery([...srv.gallery]);
      setFormStaffIds([...srv.qualifiedStaffIds]);
      setFormPublished(srv.published);
    } else {
      setEditingService(null);
      setFormName('');
      setFormDesc('');
      setFormCategory(categories[0]?.id || 'cat-hair');
      setFormPrice(420);
      setFormDiscount('');
      setFormDuration(60);
      setFormMainImage(GENERATED_IMAGES.skincare);
      setFormGallery([
        {
          id: `gal-${Date.now()}`,
          url: GENERATED_IMAGES.hero,
          caption: { ar: 'صورة الغرفة', en: 'Treatment suite' },
        },
      ]);
      setFormStaffIds([specialists[0]?.id || 'st-sara']);
      setFormPublished(true);
    }
    setEditorOpen(true);
  };

  const handleSaveService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    const discountNum = formDiscount ? Number(formDiscount) : undefined;
    const payload: ServiceItem = {
      id: editingService ? editingService.id : `srv-${Date.now()}`,
      categoryId: formCategory,
      name: editingService ? { ...editingService.name, [lang]: formName } : { ar: formName, en: formName },
      description: editingService
        ? { ...editingService.description, [lang]: formDesc }
        : { ar: formDesc || formName, en: formDesc || formName },
      price: Number(formPrice) || 0,
      discountedPrice: discountNum && discountNum > 0 ? discountNum : undefined,
      durationMinutes: Number(formDuration) || 45,
      mainImage: formMainImage,
      gallery: formGallery,
      qualifiedStaffIds: formStaffIds,
      published: formPublished,
      popularityScore: editingService ? editingService.popularityScore : 75,
      repeatRatePercent: editingService ? editingService.repeatRatePercent : 60,
    };
    if (editingService) {
      onUpdateService(payload);
    } else {
      onAddService(payload);
    }
    setEditorOpen(false);
  };

  const moveGalleryItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= formGallery.length) return;
    const copy = [...formGallery];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setFormGallery(copy);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatAr.trim() && !newCatEn.trim()) return;
    onAddCategory({
      id: `cat-${Date.now()}`,
      name: { ar: newCatAr || newCatEn, en: newCatEn || newCatAr },
      description: { ar: 'تصنيف خدمات مخصص', en: 'Custom service category' },
      sortOrder: categories.length + 1,
    });
    setNewCatAr('');
    setNewCatEn('');
    setCategoryModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{t.services.title}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t.services.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canCreate && (
            <>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-champagne)] whitespace-nowrap shrink-0 min-h-[42px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.services.addCategory}</span>
              </button>
              <button
                type="button"
                onClick={() => openEditor()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0 min-h-[42px]"
              >
                <Plus className="w-4 h-4" />
                <span>{t.services.addService}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Category Filter Strip + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCat === 'all'
                ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]'
                : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t.services.allCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCat === cat.id
                  ? 'bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]'
                  : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat.name[lang]}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full ps-9 pe-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] min-h-[40px]"
          />
        </div>
      </div>

      {/* Visual-First Service Cards Grid */}
      {visibleServices.length === 0 ? (
        <div className="p-12 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">{t.emptyResults}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCat('all');
              setSearchQuery('');
            }}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)]"
          >
            {t.clearFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleServices.map((srv) => {
            const cat = categories.find((c) => c.id === srv.categoryId);
            const qualifiedNames = srv.qualifiedStaffIds
              .map((id) => staff.find((s) => s.id === id)?.name[lang])
              .filter(Boolean)
              .join(' · ');

            return (
              <article
                key={srv.id}
                className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div>
                  <div className="relative">
                    <LuxImage src={srv.mainImage} alt={srv.name[lang]} aspectClass="aspect-[4/3]" />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/65 via-black/25 to-transparent pointer-events-none" />
                    <div className="absolute bottom-3 start-3 end-3 flex items-center justify-between text-white text-xs">
                      <span className="font-medium tracking-wide">{cat?.name[lang]}</span>
                      <span className="font-mono-nums">
                        {srv.gallery.length} {lang === 'ar' ? 'صور' : 'photos'}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-[var(--text-primary)] leading-snug">
                        {srv.name[lang]}
                      </h3>
                      <span
                        className="text-xs font-medium shrink-0"
                        style={{
                          color: srv.published ? 'var(--status-success-text)' : 'var(--status-warning-text)',
                        }}
                      >
                        {srv.published ? t.services.published : t.services.paused}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {srv.description[lang]}
                    </p>

                    <div className="pt-1 flex items-center justify-between text-sm">
                      <div className="flex items-baseline gap-2 font-mono-nums">
                        <span className="text-base font-semibold text-[var(--text-primary)]">
                          {srv.discountedPrice ?? srv.price} {t.sar}
                        </span>
                        {srv.discountedPrice && (
                          <span className="text-xs line-through text-[var(--text-muted)]">
                            {srv.price} {t.sar}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] font-mono-nums">
                        <Clock className="w-3.5 h-3.5" />
                        {srv.durationMinutes} {t.minutes}
                      </span>
                    </div>

                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {t.services.qualifiedStaff}: {qualifiedNames || (lang === 'ar' ? 'غير محدد' : 'Unassigned')}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 bg-[var(--bg-subtle)]">
                  <button
                    type="button"
                    onClick={() => setPreviewService(srv)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-rose)] hover:underline whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t.services.previewInPortal}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => onUpdateService({ ...srv, published: !srv.published })}
                          className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          {srv.published ? (lang === 'ar' ? 'إيقاف' : 'Pause') : (lang === 'ar' ? 'نشر' : 'Publish')}
                        </button>
                        <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
                        <button
                          type="button"
                          onClick={() => openEditor(srv)}
                          className="text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-rose)]"
                        >
                          {t.edit}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Service Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="p-5 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {editingService ? `${t.edit}: ${editingService.name[lang]}` : t.services.addService}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 rounded-lg hover:bg-[var(--bg-champagne)] text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveService} className="p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {lang === 'ar' ? 'اسم الخدمة' : 'Service Name'}
                  </label>
                  <input
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.services.category}
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name[lang]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  {t.services.description}
                </label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.services.originalPrice} ({t.sar})
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.services.discountedPrice}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formDiscount}
                    onChange={(e) => setFormDiscount(e.target.value)}
                    placeholder="—"
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.services.duration}
                  </label>
                  <input
                    type="number"
                    min={15}
                    step={15}
                    required
                    value={formDuration}
                    onChange={(e) => setFormDuration(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] font-mono-nums"
                  />
                </div>
              </div>

              {/* Main Image Selector & Secure Real File Upload */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    {t.services.mainImage}
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--accent-rose)] cursor-pointer hover:bg-[var(--bg-champagne)]">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingImage
                        ? lang === 'ar'
                          ? 'جاري الرفع...'
                          : 'Uploading...'
                        : lang === 'ar'
                        ? 'رفع صورة (JPEG / PNG / WebP)'
                        : 'Upload Image (JPEG / PNG / WebP)'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingImage}
                      onChange={(e) => {
                        void handleRealImageUpload(e.target.files?.[0], 'main');
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {uploadError && (
                  <p className="text-xs text-[var(--status-danger-text)]">{uploadError}</p>
                )}

                {formMainImage.startsWith('/api/uploads/') && (
                  <div className="p-2 rounded-lg border border-[var(--accent-rose)] bg-[var(--bg-canvas)] flex items-center gap-3">
                    <div className="w-20 rounded overflow-hidden shrink-0">
                      <LuxImage src={formMainImage} alt={formName || 'Preview'} aspectClass="aspect-[4/3]" />
                    </div>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {lang === 'ar' ? 'معاينة الصورة المرفوعة قبل الحفظ والنشر' : 'Uploaded image preview before saving'}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setFormMainImage(preset.url)}
                      className={`rounded-lg overflow-hidden border-2 transition-all ${
                        formMainImage === preset.url
                          ? 'border-[var(--accent-rose)]'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <LuxImage src={preset.url} alt={preset.label[lang]} aspectClass="aspect-[4/3]" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Gallery Images Reorder / Add / Upload / Remove */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    {t.services.galleryImages}
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-primary)] cursor-pointer hover:underline">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'رفع للمعرض' : 'Upload to Gallery'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploadingImage}
                        onChange={(e) => {
                          void handleRealImageUpload(e.target.files?.[0], 'gallery');
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const nextPreset = IMAGE_PRESETS[formGallery.length % IMAGE_PRESETS.length];
                        setFormGallery((prev) => [
                          ...prev,
                          {
                            id: `gal-${Date.now()}`,
                            url: nextPreset.url,
                            caption: nextPreset.label,
                          },
                        ]);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-rose)] hover:underline"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{t.services.addGalleryImage}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {formGallery.map((img, idx) => (
                    <div
                      key={img.id}
                      className="flex items-center justify-between gap-3 p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-16 rounded overflow-hidden shrink-0">
                          <LuxImage src={img.url} alt={img.caption[lang]} aspectClass="aspect-[4/3]" />
                        </div>
                        <input
                          value={img.caption[lang]}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormGallery((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, caption: { ...item.caption, [lang]: val } } : item
                              )
                            );
                          }}
                          className="text-xs bg-transparent border-b border-[var(--border-hairline)] px-1 py-1 text-[var(--text-primary)] w-44"
                        />
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveGalleryItem(idx, -1)}
                          title={t.services.reorderUp}
                          className="p-1.5 rounded hover:bg-[var(--bg-champagne)] text-[var(--text-secondary)]"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveGalleryItem(idx, 1)}
                          title={t.services.reorderDown}
                          className="p-1.5 rounded hover:bg-[var(--bg-champagne)] text-[var(--text-secondary)]"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormGallery((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded hover:bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Qualified Staff */}
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                  {t.services.qualifiedStaff}
                </label>
                <div className="flex flex-wrap gap-2">
                  {specialists.map((sp) => {
                    const active = formStaffIds.includes(sp.id);
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() =>
                          setFormStaffIds((prev) =>
                            prev.includes(sp.id) ? prev.filter((id) => id !== sp.id) : [...prev, sp.id]
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                          active
                            ? 'bg-[var(--accent-rose-soft)] border-[var(--accent-rose)] text-[var(--text-primary)] font-medium'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5 text-[var(--accent-rose)]" />}
                        <span>{sp.name[lang]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formPublished}
                    onChange={(e) => setFormPublished(e.target.checked)}
                    className="accent-[var(--accent-rose)]"
                  />
                  <span>{t.services.published}</span>
                </label>

                <div className="flex items-center gap-2">
                  {editingService && canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteService(editingService.id);
                        setEditorOpen(false);
                      }}
                      className="px-3.5 py-2 rounded-lg text-xs font-medium text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)]"
                    >
                      {t.delete}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-strong)] text-[var(--text-secondary)]"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]"
                  >
                    {t.save}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Client Portal Preview Modal */}
      {previewService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t.services.previewInPortal}
              </span>
              <button
                type="button"
                onClick={() => setPreviewService(null)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-champagne)] text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="rounded-2xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                <LuxImage src={previewService.mainImage} alt={previewService.name[lang]} aspectClass="aspect-[4/3]" />
                <div className="p-5 space-y-3">
                  <div className="text-xs text-[var(--accent-rose)] font-medium">
                    {categories.find((c) => c.id === previewService.categoryId)?.name[lang]} · {previewService.durationMinutes} {t.minutes}
                  </div>
                  <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                    {previewService.name[lang]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {previewService.description[lang]}
                  </p>
                  {previewService.gallery.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 pt-2">
                      {previewService.gallery.map((g) => (
                        <div key={g.id} className="rounded-lg overflow-hidden">
                          <LuxImage src={g.url} alt={g.caption[lang]} aspectClass="aspect-[4/3]" />
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between">
                    <span className="text-lg font-semibold font-mono-nums text-[var(--text-primary)]">
                      {previewService.discountedPrice ?? previewService.price} {t.sar}
                    </span>
                    <span className="px-4 py-2 rounded-xl bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10] text-xs font-medium">
                      {t.portal.selectService}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <form
            onSubmit={handleAddCategory}
            className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.services.addCategory}</h2>
              <button type="button" onClick={() => setCategoryModalOpen(false)} className="p-1.5 text-[var(--text-secondary)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'الاسم بالعربية' : 'Arabic Name'}
              </label>
              <input
                required
                value={newCatAr}
                onChange={(e) => setNewCatAr(e.target.value)}
                placeholder="مثال: العناية بالرموش"
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                {lang === 'ar' ? 'الاسم بالإنجليزية' : 'English Name'}
              </label>
              <input
                required
                value={newCatEn}
                onChange={(e) => setNewCatEn(e.target.value)}
                placeholder="e.g. Lash Artistry"
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCategoryModalOpen(false)} className="px-4 py-2 text-xs rounded-lg border border-[var(--border-strong)]">
                {t.cancel}
              </button>
              <button type="submit" className="px-4 py-2 text-xs rounded-lg bg-[var(--accent-plum)] text-[var(--bg-canvas)] dark:text-[#120E10]">
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
