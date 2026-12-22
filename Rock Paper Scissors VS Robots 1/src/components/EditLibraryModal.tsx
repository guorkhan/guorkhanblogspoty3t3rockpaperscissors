import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Folder,
  FolderPlus,
  Home,
  MessageSquareText,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  compressImageFile,
  resetCustomLibrary,
  saveCustomLibrary,
  splitSentenceForBlank,
} from '../game/questions';
import type {
  CardFolder,
  CustomLibraryData,
  SentenceEntry,
  SentenceTopic,
  VocabItem,
} from '../game/types';
import { ClothingIllustration } from './ClothingIllustration';

interface EditLibraryModalProps {
  library: CustomLibraryData;
  onSaveAndClose: (updated: CustomLibraryData) => void;
  onCloseWithoutSaving: () => void;
}

type EditorTab = 'vocab' | 'sentences';

type InlineDialog =
  | { type: 'add_folder'; value: string }
  | { type: 'rename_folder'; value: string }
  | { type: 'confirm_delete_folder' }
  | { type: 'confirm_restore' }
  | null;

const TOPIC_OPTIONS: { value: Exclude<SentenceTopic, 'all'>; label: string }[] = [
  { value: 'clothes_have', label: 'Clothes (Have/Has got)' },
  { value: 'clothes_wearing', label: 'Clothes (Wearing)' },
  { value: 'appearance', label: 'Appearance (Hair & Eyes)' },
];

export const EditLibraryModal: React.FC<EditLibraryModalProps> = ({
  library,
  onSaveAndClose,
  onCloseWithoutSaving,
}) => {
  const [draft, setDraft] = useState<CustomLibraryData>(() => ({
    activeFolderId: library.activeFolderId,
    folders: library.folders.map((f) => ({
      ...f,
      vocabItems: f.vocabItems.map((v) => ({ ...v })),
      sentences: f.sentences.map((s) => ({ ...s, illustration: { ...s.illustration } })),
    })),
  }));
  const [activeTab, setActiveTab] = useState<EditorTab>('vocab');
  const [searchQuery, setSearchQuery] = useState('');
  const [dialog, setDialog] = useState<InlineDialog>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const singleUploadRef = useRef<HTMLInputElement | null>(null);
  const bulkUploadRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadTargetRef = useRef<{ tab: EditorTab; index: number } | null>(null);

  const activeFolder: CardFolder = useMemo(() => {
    return (
      draft.folders.find((f) => f.id === draft.activeFolderId) ?? draft.folders[0]
    );
  }, [draft]);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const updateActiveFolder = (updater: (folder: CardFolder) => CardFolder) => {
    setDraft((prev) => ({
      ...prev,
      folders: prev.folders.map((f) =>
        f.id === activeFolder.id ? updater(f) : f
      ),
    }));
  };

  // --- Card CRUD ---
  const handleAddCard = () => {
    if (activeTab === 'vocab') {
      const uid = `custom-${Date.now()}`;
      const newCard: VocabItem = {
        id: uid,
        itemKey: 'hat',
        label: 'new word',
        filename: `${uid}.png`,
        imageUrl: '',
        defaultColor: 'blue',
      };
      updateActiveFolder((f) => ({
        ...f,
        vocabItems: [newCard, ...f.vocabItems],
      }));
      showToast('Added a new vocabulary card at the top.');
    } else {
      const id = `custom-s-${Date.now()}`;
      const newSentence: SentenceEntry = {
        id,
        topic: 'clothes_have',
        subject: 'He',
        sentence: 'He has got a blue hat.',
        beforeBlank: 'He has got a ',
        blankAnswer: 'blue',
        afterBlank: ' hat.',
        blankDistractors: ['red', 'green', 'yellow'],
        illustration: {
          subject: 'He',
          category: 'clothes',
          itemKey: 'hat',
          color: 'blue',
        },
        imageUrl: '',
      };
      updateActiveFolder((f) => ({
        ...f,
        sentences: [newSentence, ...f.sentences],
      }));
      showToast('Added a new sentence card at the top.');
    }
  };

  const handleUpdateVocab = (index: number, patch: Partial<VocabItem>) => {
    updateActiveFolder((f) => {
      const next = [...f.vocabItems];
      next[index] = { ...next[index], ...patch };
      return { ...f, vocabItems: next };
    });
  };

  const handleDeleteVocab = (index: number) => {
    if (activeFolder.vocabItems.length <= 4) {
      showToast('Keep at least 4 vocabulary cards for multiple-choice options.');
      return;
    }
    updateActiveFolder((f) => ({
      ...f,
      vocabItems: f.vocabItems.filter((_, i) => i !== index),
    }));
  };

  const handleUpdateSentence = (
    index: number,
    fullSentence: string,
    blankAnswer: string,
    topic: Exclude<SentenceTopic, 'all'>,
    imageUrl?: string
  ) => {
    updateActiveFolder((f) => {
      const next = [...f.sentences];
      const existing = next[index];
      const split = splitSentenceForBlank(fullSentence, blankAnswer);
      next[index] = {
        ...existing,
        sentence: fullSentence,
        topic,
        beforeBlank: split.beforeBlank,
        blankAnswer: split.blankAnswer,
        afterBlank: split.afterBlank,
        imageUrl: imageUrl !== undefined ? imageUrl : existing.imageUrl,
      };
      return { ...f, sentences: next };
    });
  };

  const handleDeleteSentence = (index: number) => {
    if (activeFolder.sentences.length <= 2) {
      showToast('Keep at least 2 sentence cards in this folder.');
      return;
    }
    updateActiveFolder((f) => ({
      ...f,
      sentences: f.sentences.filter((_, i) => i !== index),
    }));
  };

  // --- Image Upload (Single & Bulk) ---
  const triggerSingleUpload = (tab: EditorTab, index: number) => {
    pendingUploadTargetRef.current = { tab, index };
    if (singleUploadRef.current) {
      singleUploadRef.current.value = '';
      singleUploadRef.current.click();
    }
  };

  const handleSingleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = pendingUploadTargetRef.current;
    if (!file || !target) return;

    try {
      const dataUrl = await compressImageFile(file);
      if (target.tab === 'vocab') {
        handleUpdateVocab(target.index, { imageUrl: dataUrl });
      } else {
        const s = activeFolder.sentences[target.index];
        if (s) {
          handleUpdateSentence(target.index, s.sentence, s.blankAnswer, s.topic, dataUrl);
        }
      }
      showToast('Image updated!');
    } catch {
      showToast('Could not load that image file.');
    }
  };

  const handleBulkFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    let added = 0;
    const newItems: VocabItem[] = [];

    for (const file of files) {
      try {
        const dataUrl = await compressImageFile(file);
        const baseName = file.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim()
          .toLowerCase();
        newItems.push({
          id: `bulk-${Date.now()}-${added}`,
          itemKey: 'hat',
          label: baseName || 'item',
          filename: file.name,
          imageUrl: dataUrl,
          defaultColor: 'blue',
        });
        added += 1;
      } catch {
        // skip unreadable file
      }
    }

    if (added > 0) {
      updateActiveFolder((f) => ({
        ...f,
        vocabItems: [...newItems, ...f.vocabItems],
      }));
      setActiveTab('vocab');
      showToast(`Uploaded ${added} image card${added === 1 ? '' : 's'}!`);
    }
  };

  // --- Folder CRUD ---
  const handleConfirmDialog = () => {
    if (!dialog) return;

    if (dialog.type === 'add_folder') {
      const name = dialog.value.trim();
      if (!name) return;
      const newId = `folder-${Date.now()}`;
      const cloned: CardFolder = {
        id: newId,
        name,
        vocabItems: activeFolder.vocabItems.map((v) => ({ ...v })),
        sentences: activeFolder.sentences.map((s) => ({
          ...s,
          illustration: { ...s.illustration },
        })),
      };
      setDraft((prev) => ({
        activeFolderId: newId,
        folders: [...prev.folders, cloned],
      }));
      setDialog(null);
      showToast(`Created folder "${name}".`);
    } else if (dialog.type === 'rename_folder') {
      const name = dialog.value.trim();
      if (!name) return;
      updateActiveFolder((f) => ({ ...f, name }));
      setDialog(null);
      showToast(`Renamed folder to "${name}".`);
    } else if (dialog.type === 'confirm_delete_folder') {
      if (draft.folders.length <= 1) {
        setDialog(null);
        showToast('At least one folder must remain.');
        return;
      }
      const remaining = draft.folders.filter((f) => f.id !== activeFolder.id);
      setDraft({
        activeFolderId: remaining[0].id,
        folders: remaining,
      });
      setDialog(null);
      showToast('Folder deleted.');
    } else if (dialog.type === 'confirm_restore') {
      const defaults = resetCustomLibrary();
      setDraft(defaults);
      setBrokenImages({});
      setDialog(null);
      showToast('Restored all default cards and folders.');
    }
  };

  const handleSaveAndMainMenu = () => {
    const result = saveCustomLibrary(draft);
    if (!result.ok) {
      setStorageError(
        result.error ??
          'Browser storage is full. Remove large custom images or extra cards and try saving again.'
      );
      return;
    }
    setStorageError(null);
    onSaveAndClose(draft);
  };

  const query = searchQuery.trim().toLowerCase();
  const filteredVocab = activeFolder.vocabItems
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => !query || item.label.toLowerCase().includes(query));

  const filteredSentences = activeFolder.sentences
    .map((entry, idx) => ({ entry, idx }))
    .filter(
      ({ entry }) =>
        !query ||
        entry.sentence.toLowerCase().includes(query) ||
        entry.blankAnswer.toLowerCase().includes(query)
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit Cards and Folders"
      data-testid="edit-library-modal"
      className="fixed inset-0 z-50 flex flex-col bg-[#091124] text-white overflow-hidden select-text"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 0%, rgba(30, 64, 175, 0.28), transparent 55%)',
      }}
    >
      {/* Hidden File Inputs */}
      <input
        ref={singleUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleSingleFileChange}
      />
      <input
        ref={bulkUploadRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleBulkFilesChange}
      />

      {/* Scrollable Editor Viewport */}
      <div className="flex-1 overflow-y-auto editor-scroll px-3 sm:px-6 py-4 sm:py-6">
        <div className="max-w-6xl mx-auto flex flex-col gap-4">
          {/* TOP HEADER & TOOLBAR CARD (Matches Reference Screenshot) */}
          <div className="rounded-3xl bg-[#111b33] border border-[#243456] shadow-2xl p-4 sm:p-5 flex flex-col gap-4">
            {/* Row 1: Home Button + Golden Title + Save & Main Menu */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Back to Main Menu without saving"
                  onClick={onCloseWithoutSaving}
                  className="w-12 h-12 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 border-2 border-amber-200/80 shadow-lg flex items-center justify-center text-slate-900 active:translate-y-0.5 transition-all cursor-pointer"
                >
                  <Home className="w-6 h-6 stroke-[2.5]" />
                </button>
                <div className="flex items-center gap-2.5">
                  <Pencil className="w-6 h-6 text-amber-400 shrink-0" />
                  <h1 className="font-display font-bold text-2xl sm:text-3xl text-amber-300 tracking-wide">
                    Edit Cards &amp; Folders
                  </h1>
                </div>
              </div>

              <button
                type="button"
                data-testid="save-main-menu-btn"
                onClick={handleSaveAndMainMenu}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-b from-sky-400 via-blue-500 to-blue-600 hover:from-sky-300 hover:to-blue-500 border-2 border-sky-300/80 border-b-4 border-b-blue-800 text-white font-display font-bold text-base sm:text-lg shadow-lg active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Save className="w-5 h-5 shrink-0" />
                <span>Save &amp; Main Menu</span>
              </button>
            </div>

            {/* Row 2: Colorful Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="add-card-btn"
                onClick={handleAddCard}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-800 text-white font-bold text-sm shadow-md active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>Add Card</span>
              </button>

              <button
                type="button"
                onClick={() => setDialog({ type: 'add_folder', value: '' })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-500 border-b-4 border-violet-800 text-white font-bold text-sm shadow-md active:translate-y-0.5 transition-all cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
                <span>Add Folder</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setDialog({ type: 'rename_folder', value: activeFolder.name })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-orange-600 hover:bg-orange-500 border-b-4 border-orange-800 text-white font-bold text-sm shadow-md active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
                <span>Rename Folder</span>
              </button>

              <button
                type="button"
                disabled={draft.folders.length <= 1}
                onClick={() => setDialog({ type: 'confirm_delete_folder' })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-red-600 hover:bg-red-500 disabled:opacity-45 border-b-4 border-red-800 text-white font-bold text-sm shadow-md active:translate-y-0.5 transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Folder</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (bulkUploadRef.current) {
                    bulkUploadRef.current.value = '';
                    bulkUploadRef.current.click();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-cyan-600 hover:bg-cyan-500 border-b-4 border-cyan-800 text-white font-bold text-sm shadow-md active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Package className="w-4 h-4" />
                <span>Bulk Upload</span>
              </button>

              <button
                type="button"
                onClick={() => setDialog({ type: 'confirm_restore' })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-500 border-b-4 border-amber-800 text-white font-bold text-sm shadow-md active:translate-y-0.5 transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restore Defaults</span>
              </button>
            </div>
          </div>

          {/* STORAGE QUOTA WARNING BANNER (Prevents silent edit loss) */}
          {storageError && (
            <div
              role="alert"
              data-testid="editor-storage-warning"
              className="rounded-2xl bg-red-500/20 border-2 border-red-400/80 text-red-100 px-4 py-3 text-sm font-bold flex items-start justify-between gap-3 shadow-lg"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-amber-200 font-extrabold">Save Failed — Storage Limit Reached</p>
                  <p className="text-red-100/95 font-semibold mt-0.5">{storageError}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Dismiss storage warning"
                onClick={() => setStorageError(null)}
                className="p-1 rounded-lg hover:bg-red-500/30 text-red-200 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* STATUS BANNER */}
          {statusMessage && (
            <div className="rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 px-4 py-2.5 text-sm font-bold">
              {statusMessage}
            </div>
          )}

          {/* FOLDER TABS + CARD DECK SWITCHER + SEARCH */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Folder Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {draft.folders.map((folder) => {
                const isActive = folder.id === activeFolder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, activeFolderId: folder.id }))
                    }
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl font-display font-bold text-sm sm:text-base transition-all cursor-pointer ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 shadow-lg border-b-4 border-amber-600'
                        : 'bg-[#13203d] text-slate-200 hover:bg-[#1b2d54] border border-[#2a3f6b]'
                    }`}
                  >
                    <Folder className="w-4 h-4 shrink-0" />
                    <span>
                      {folder.name} (
                      {activeTab === 'vocab'
                        ? folder.vocabItems.length
                        : folder.sentences.length}
                      )
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Deck Type Switcher + Quick Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-2xl bg-[#111b33] p-1 border border-[#243456]">
                <button
                  type="button"
                  data-testid="tab-vocab"
                  onClick={() => setActiveTab('vocab')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                    activeTab === 'vocab'
                      ? 'bg-sky-500 text-white shadow-xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Vocabulary ({activeFolder.vocabItems.length})</span>
                </button>
                <button
                  type="button"
                  data-testid="tab-sentences"
                  onClick={() => setActiveTab('sentences')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                    activeTab === 'sentences'
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <MessageSquareText className="w-4 h-4" />
                  <span>Sentences ({activeFolder.sentences.length})</span>
                </button>
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cards..."
                aria-label="Search cards"
                className="w-44 sm:w-52 px-3.5 py-2 rounded-xl bg-[#0b1326] border border-[#2b3f66] text-sm font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* CARD LIST: VOCABULARY TAB (Zero Audio buttons, Zero Turkish fields) */}
          {activeTab === 'vocab' && (
            <div className="flex flex-col gap-3">
              {filteredVocab.map(({ item, idx }) => {
                const imgSrc = item.imageUrl || `./images/${item.filename}`;
                const imgBroken = Boolean(brokenImages[`v-${idx}-${imgSrc}`]);

                return (
                  <div
                    key={`vocab-${idx}-${item.id}`}
                    className="rounded-3xl bg-[#111b33] border border-[#243456] p-4 flex flex-col sm:flex-row items-center gap-4 shadow-lg"
                  >
                    {/* Clickable Image Preview */}
                    <button
                      type="button"
                      onClick={() => triggerSingleUpload('vocab', idx)}
                      title="Click to upload/replace card image"
                      className="group relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-2xl bg-white border-2 border-slate-300 overflow-hidden flex items-center justify-center shadow-md cursor-pointer"
                    >
                      {imgSrc && !imgBroken ? (
                        <img
                          src={imgSrc}
                          alt={item.label}
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [`v-${idx}-${imgSrc}`]: true,
                            }))
                          }
                          className="w-full h-full object-contain p-1.5"
                        />
                      ) : (
                        <ClothingIllustration
                          itemKey={item.itemKey}
                          color={item.defaultColor}
                        />
                      )}
                      <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-xs font-bold gap-1">
                        <Upload className="w-4 h-4" />
                        <span>Upload</span>
                      </div>
                    </button>

                    {/* Editable Fields (English Word + Image Path — NO Turkish, NO Audio) */}
                    <div className="flex-1 w-full grid grid-cols-1 md:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                          Word (Lowercase)
                        </span>
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) =>
                            handleUpdateVocab(idx, {
                              label: e.target.value.toLowerCase(),
                            })
                          }
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#070d1c] border border-[#2b3f66] text-white font-bold text-base focus:outline-none focus:border-amber-400"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                          Image File / URL (Netlify images/ folder)
                        </span>
                        <input
                          type="text"
                          value={item.imageUrl || `./images/${item.filename}`}
                          onChange={(e) =>
                            handleUpdateVocab(idx, { imageUrl: e.target.value })
                          }
                          placeholder="./images/hat.png"
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#070d1c] border border-[#2b3f66] text-slate-200 font-semibold text-sm focus:outline-none focus:border-amber-400"
                        />
                      </label>
                    </div>

                    {/* Red Delete Card Button */}
                    <button
                      type="button"
                      aria-label={`Delete ${item.label}`}
                      onClick={() => handleDeleteVocab(idx)}
                      className="w-11 h-11 shrink-0 rounded-2xl bg-red-600 hover:bg-red-500 border-b-4 border-red-800 text-white flex items-center justify-center shadow-md active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* CARD LIST: SENTENCES TAB (Includes all 94 sentences + 4 Atatürk sentences) */}
          {activeTab === 'sentences' && (
            <div className="flex flex-col gap-3">
              {filteredSentences.map(({ entry, idx }) => {
                const imgSrc = entry.imageUrl || '';
                const imgBroken = Boolean(brokenImages[`s-${idx}-${imgSrc}`]);

                return (
                  <div
                    key={entry.id}
                    className="rounded-3xl bg-[#111b33] border border-[#243456] p-4 flex flex-col sm:flex-row items-center gap-4 shadow-lg"
                  >
                    {/* Clickable Image Preview */}
                    <button
                      type="button"
                      onClick={() => triggerSingleUpload('sentences', idx)}
                      title="Click to upload/replace sentence card image"
                      className="group relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-2xl bg-white border-2 border-slate-300 overflow-hidden flex items-center justify-center shadow-md cursor-pointer"
                    >
                      {imgSrc && !imgBroken ? (
                        <img
                          src={imgSrc}
                          alt={entry.subject}
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [`s-${idx}-${imgSrc}`]: true,
                            }))
                          }
                          className="w-full h-full object-contain p-1.5"
                        />
                      ) : (
                        <ClothingIllustration illustration={entry.illustration} />
                      )}
                      <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-xs font-bold gap-1">
                        <Upload className="w-4 h-4" />
                        <span>Upload</span>
                      </div>
                    </button>

                    {/* Editable Fields (Sentence, Blank Word, Topic, Image Path — NO Turkish, NO Audio) */}
                    <div className="flex-1 w-full grid grid-cols-1 md:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5 md:col-span-2">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                          Sentence (Fill in the Blanks &amp; Word Order)
                        </span>
                        <input
                          type="text"
                          value={entry.sentence}
                          onChange={(e) =>
                            handleUpdateSentence(
                              idx,
                              e.target.value,
                              entry.blankAnswer,
                              entry.topic
                            )
                          }
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#070d1c] border border-[#2b3f66] text-white font-bold text-base focus:outline-none focus:border-amber-400"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                          Missing Word (Blank Answer)
                        </span>
                        <input
                          type="text"
                          value={entry.blankAnswer}
                          onChange={(e) =>
                            handleUpdateSentence(
                              idx,
                              entry.sentence,
                              e.target.value,
                              entry.topic
                            )
                          }
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#070d1c] border border-[#2b3f66] text-amber-300 font-bold text-sm focus:outline-none focus:border-amber-400"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="flex flex-col gap-1.5">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Topic
                          </span>
                          <select
                            value={entry.topic}
                            onChange={(e) =>
                              handleUpdateSentence(
                                idx,
                                entry.sentence,
                                entry.blankAnswer,
                                e.target.value as Exclude<SentenceTopic, 'all'>
                              )
                            }
                            className="w-full px-3 py-2.5 rounded-2xl bg-[#070d1c] border border-[#2b3f66] text-slate-100 font-bold text-sm focus:outline-none focus:border-amber-400"
                          >
                            {TOPIC_OPTIONS.map((t) => (
                              <option key={t.value} value={t.value}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="flex flex-col gap-1.5">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Image Path (Optional)
                          </span>
                          <input
                            type="text"
                            value={entry.imageUrl ?? ''}
                            onChange={(e) =>
                              handleUpdateSentence(
                                idx,
                                entry.sentence,
                                entry.blankAnswer,
                                entry.topic,
                                e.target.value
                              )
                            }
                            placeholder="./images/ataturk.png"
                            className="w-full px-3 py-2.5 rounded-2xl bg-[#070d1c] border border-[#2b3f66] text-slate-200 font-semibold text-sm focus:outline-none focus:border-amber-400"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Red Delete Card Button */}
                    <button
                      type="button"
                      aria-label={`Delete sentence ${entry.sentence}`}
                      onClick={() => handleDeleteSentence(idx)}
                      className="w-11 h-11 shrink-0 rounded-2xl bg-red-600 hover:bg-red-500 border-b-4 border-red-800 text-white flex items-center justify-center shadow-md active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* INLINE CONFIRMATION / INPUT DIALOG (No window.prompt/confirm!) */}
      {dialog && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#111b33] border-2 border-amber-400/80 p-5 shadow-2xl flex flex-col gap-4">
            <h2 className="font-display font-bold text-xl text-amber-300">
              {dialog.type === 'add_folder' && 'Create New Folder'}
              {dialog.type === 'rename_folder' && 'Rename Folder'}
              {dialog.type === 'confirm_delete_folder' && 'Delete Current Folder?'}
              {dialog.type === 'confirm_restore' && 'Restore Default Cards?'}
            </h2>

            {(dialog.type === 'add_folder' || dialog.type === 'rename_folder') && (
              <input
                type="text"
                autoFocus
                value={dialog.value}
                onChange={(e) => setDialog({ ...dialog, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmDialog();
                }}
                placeholder="Folder name..."
                className="w-full px-4 py-3 rounded-2xl bg-[#070d1c] border border-[#324a78] text-white font-bold focus:outline-none focus:border-amber-400"
              />
            )}

            {dialog.type === 'confirm_delete_folder' && (
              <p className="text-sm font-semibold text-slate-300">
                Delete &ldquo;{activeFolder.name}&rdquo; and all cards inside it?
              </p>
            )}

            {dialog.type === 'confirm_restore' && (
              <p className="text-sm font-semibold text-slate-300">
                Reset all folders and cards back to the original 21 Vocabulary words and 94
                Sentences (including the 4 Atatürk cards)?
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDialog(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDialog}
                className={`px-5 py-2.5 rounded-xl font-bold text-sm text-white cursor-pointer ${
                  dialog.type === 'confirm_delete_folder'
                    ? 'bg-red-600 hover:bg-red-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
