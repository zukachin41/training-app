'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  format,
  isValid,
  parseISO,
} from 'date-fns';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FATIGUE_LEVELS, CONDITION_OPTIONS, MAX_PHOTO_SIZE_MB } from '@/lib/constants';
import type { TrainingRecord, MealPhoto } from '@/lib/types';

export interface RecordFormProps {
  /** 編集モード時は既存レコードを渡す */
  record?: TrainingRecord;
  /** 編集モード時の既存写真 */
  existingPhotos?: MealPhoto[];
  /** 既存写真の削除（写真レコード） */
  onRemoveExistingPhoto?: (photo: MealPhoto) => void;
  mode: 'new' | 'edit';
  isDemoMode?: boolean;
}

interface Draft {
  record_date: string;
  sleep_hours: string;
  fatigue_level: string;
  condition: string;
  running_distance: string;
  training_content: string;
  feelings: string;
  photos: DraftPhoto[];
}

interface DraftPhoto {
  blob: Blob;
  name: string;
  type: string;
  lastModified: number;
}

const DRAFT_KEY = 'training-record-draft';
const DRAFT_DATABASE = 'training-record-drafts';
const DRAFT_STORE = 'drafts';
const DRAFT_ID = 'current';

function openDraftDatabase(): Promise<IDBDatabase> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.reject(new Error('このブラウザーでは下書き保存を利用できません。'));
  }

  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DRAFT_DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DRAFT_STORE)) {
        request.result.createObjectStore(DRAFT_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('下書きデータベースを開けませんでした。'));
  });
}

async function loadDraft(): Promise<Draft | null> {
  if (typeof window === 'undefined') return null;

  if (window.indexedDB) {
    const database = await openDraftDatabase();
    try {
      const storedDraft = await new Promise<Draft | null>((resolve, reject) => {
        const transaction = database.transaction(DRAFT_STORE, 'readonly');
        const request = transaction.objectStore(DRAFT_STORE).get(DRAFT_ID);
        let draft: Draft | null = null;
        request.onsuccess = () => {
          draft = request.result ?? null;
        };
        transaction.oncomplete = () => resolve(draft);
        transaction.onerror = () =>
          reject(transaction.error ?? new Error('下書きを読み込めませんでした。'));
        transaction.onabort = () =>
          reject(transaction.error ?? new Error('下書きの読み込みが中断されました。'));
      });
      if (storedDraft) return storedDraft;
    } finally {
      database.close();
    }
  }

  const raw = localStorage.getItem(DRAFT_KEY);
  if (!raw) return null;

  const legacyDraft: Partial<Draft> = JSON.parse(raw);
  return {
    record_date: legacyDraft.record_date ?? '',
    sleep_hours: legacyDraft.sleep_hours ?? '',
    fatigue_level: legacyDraft.fatigue_level ?? '',
    condition: legacyDraft.condition ?? '',
    running_distance: legacyDraft.running_distance ?? '',
    training_content: legacyDraft.training_content ?? '',
    feelings: legacyDraft.feelings ?? '',
    photos: [],
  };
}

async function storeDraft(draft: Draft): Promise<void> {
  const database = await openDraftDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(DRAFT_STORE, 'readwrite');
      transaction.objectStore(DRAFT_STORE).put(draft, DRAFT_ID);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('下書きを保存できませんでした。'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('下書きの保存が中断されました。'));
    });
  } finally {
    database.close();
  }
}

async function clearDraft(): Promise<void> {
  if (typeof window !== 'undefined' && window.indexedDB) {
    const database = await openDraftDatabase();
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(DRAFT_STORE, 'readwrite');
        transaction.objectStore(DRAFT_STORE).delete(DRAFT_ID);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () =>
          reject(transaction.error ?? new Error('下書きを削除できませんでした。'));
        transaction.onabort = () =>
          reject(transaction.error ?? new Error('下書きの削除が中断されました。'));
      });
    } finally {
      database.close();
    }
  }
  localStorage.removeItem(DRAFT_KEY);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '不明なエラーが発生しました。';
}

export function RecordForm(props: RecordFormProps) {
  return <RecordFormInner {...props} />;
}

function RecordFormInner({
  record,
  existingPhotos = [],
  onRemoveExistingPhoto,
  mode,
  isDemoMode = false,
}: RecordFormProps) {
  const router = useRouter();
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [recordDate, setRecordDate] = useState(record?.record_date ?? todayStr);
  const [sleepHours, setSleepHours] = useState(
    record?.sleep_hours != null ? String(record.sleep_hours) : ''
  );
  const [fatigueLevel, setFatigueLevel] = useState<string>(
    record?.fatigue_level != null ? String(record.fatigue_level) : ''
  );
  const [condition, setCondition] = useState<string>(record?.condition ?? '');
  const [runningDistance, setRunningDistance] = useState(
    record?.running_distance != null ? String(record.running_distance) : ''
  );
  const [trainingContent, setTrainingContent] = useState(
    record?.training_content ?? ''
  );
  const [feelings, setFeelings] = useState(record?.feelings ?? '');
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const photoPreviewUrls = useRef<string[]>([]);

  useEffect(() => {
    if (mode !== 'new' || isDemoMode) return;

    const requestedDate = new URLSearchParams(window.location.search).get('date');
    if (requestedDate) {
      const parsedDate = parseISO(requestedDate);
      if (
        isValid(parsedDate) &&
        format(parsedDate, 'yyyy-MM-dd') === requestedDate
      ) {
        setRecordDate(requestedDate);
      }
    }

    let active = true;
    loadDraft()
      .then((draft) => {
        if (active) setHasDraft(Boolean(draft));
      })
      .catch((draftError: unknown) => {
        if (active) setError(`下書きの確認に失敗しました: ${errorMessage(draftError)}`);
      });

    return () => {
      active = false;
    };
  }, [mode, isDemoMode]);

  useEffect(
    () => () => {
      photoPreviewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    []
  );

  // 編集画面で新規追加した写真のプレビュー
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      if (file.size > MAX_PHOTO_SIZE_MB * 1024 * 1024) {
        setError(`画像サイズは${MAX_PHOTO_SIZE_MB}MB以下にしてください。`);
        return;
      }
    }
    setError('');
    const previews = files.map((file) => URL.createObjectURL(file));
    photoPreviewUrls.current.push(...previews);
    setPhotos((prev) => [...prev, ...files]);
    setPhotoPreviews((prev) => [...prev, ...previews]);
  }

  function removeNewPhoto(index: number) {
    const preview = photoPreviews[index];
    if (preview) {
      URL.revokeObjectURL(preview);
      photoPreviewUrls.current = photoPreviewUrls.current.filter(
        (url) => url !== preview
      );
    }
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setPhotoPreviews((prev) => prev.filter((_, i) => i !== index));
  }

  // 下書きを一時保存する
  async function saveDraft() {
    const draft: Draft = {
      record_date: recordDate,
      sleep_hours: sleepHours,
      fatigue_level: fatigueLevel,
      condition: condition,
      running_distance: runningDistance,
      training_content: trainingContent,
      feelings: feelings,
      photos: photos.map((photo) => ({
        blob: photo,
        name: photo.name,
        type: photo.type,
        lastModified: photo.lastModified,
      })),
    };
    setError('');
    try {
      await storeDraft(draft);
      setHasDraft(true);
      alert('下書きを保存しました。');
    } catch (draftError) {
      setError(`下書きの保存に失敗しました: ${errorMessage(draftError)}`);
    }
  }

  // 下書きを復元する
  async function restoreDraft() {
    setError('');
    try {
      const draft = await loadDraft();
      if (!draft) {
        setHasDraft(false);
        return;
      }

      setRecordDate(draft.record_date || todayStr);
      setSleepHours(draft.sleep_hours ?? '');
      setFatigueLevel(draft.fatigue_level ?? '');
      setCondition(draft.condition ?? '');
      setRunningDistance(draft.running_distance ?? '');
      setTrainingContent(draft.training_content ?? '');
      setFeelings(draft.feelings ?? '');

      const restoredPhotos = (draft.photos ?? []).map(
        (photo) =>
          new File([photo.blob], photo.name, {
            type: photo.type,
            lastModified: photo.lastModified,
          })
      );
      const previews = restoredPhotos.map((photo) => URL.createObjectURL(photo));
      photoPreviewUrls.current.push(...previews);
      setPhotos(restoredPhotos);
      setPhotoPreviews(previews);
      setHasDraft(false);
    } catch (draftError) {
      setError(`下書きの復元に失敗しました: ${errorMessage(draftError)}`);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (isDemoMode) {
      setError('デモでは記録を保存できません。入力内容は画面を離れると失われます。');
      return;
    }

    if (!fatigueLevel) {
      setError('疲労度を選択してください。');
      return;
    }
    if (!condition) {
      setError('体調を選択してください。');
      return;
    }

    setIsSaving(true);

    const payload = {
      record_date: recordDate,
      sleep_hours: sleepHours === '' ? null : Number(sleepHours),
      fatigue_level: Number(fatigueLevel),
      condition,
      running_distance: runningDistance === '' ? null : Number(runningDistance),
      training_content: trainingContent,
      feelings: feelings,
    };

    const res = await fetch(
      mode === 'new' ? '/api/records' : `/api/records/${record?.record_id}`,
      {
        method: mode === 'new' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || '保存に失敗しました。');
      setIsSaving(false);
      return;
    }

    const { record_id: recordId } = await res.json();

    // 新規に選択した写真をアップロード
    if (photos.length > 0) {
      const uploadRes = await fetch(`/api/records/${recordId}/photos`, {
        method: 'POST',
        body: (() => {
          const formData = new FormData();
          photos.forEach((photo) => formData.append('photos', photo));
          return formData;
        })(),
      });

      if (!uploadRes.ok) {
        const data = await uploadRes.json();
        setError(data.error || '写真のアップロードに失敗しました。');
        setIsSaving(false);
        return;
      }
    }

    // 成功したら下書きを消す
    try {
      await clearDraft();
    } catch (draftError) {
      alert(`記録は保存されましたが、下書きの削除に失敗しました: ${errorMessage(draftError)}`);
    }

    router.replace(`/records/${recordId}`);
  }

  return (
    <>
      {mode === 'new' && !isDemoMode && hasDraft && (
        <div className="mb-5 rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-violet-800">
          保存された下書きがあります。「下書きを復元」ボタンで入力内容を戻せます。
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="record_date">記録日</Label>
        <Input
          id="record_date"
          type="date"
          value={recordDate}
          onChange={(e) => setRecordDate(e.target.value)}
          max={todayStr}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="sleep_hours">睡眠時間（時間）</Label>
        <Input
          id="sleep_hours"
          type="number"
          step="0.5"
          min="0"
          max="24"
          value={sleepHours}
          onChange={(e) => setSleepHours(e.target.value)}
          placeholder="例：7.5"
        />
      </div>

      <div className="space-y-2">
        <Label>疲労度</Label>
        <Select value={fatigueLevel} onValueChange={setFatigueLevel}>
          <SelectTrigger>
            <SelectValue placeholder="選択してください" />
          </SelectTrigger>
          <SelectContent>
            {FATIGUE_LEVELS.map((level) => (
              <SelectItem key={level.value} value={String(level.value)}>
                {level.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>体調</Label>
        <Select value={condition} onValueChange={setCondition}>
          <SelectTrigger>
            <SelectValue placeholder="選択してください" />
          </SelectTrigger>
          <SelectContent>
            {CONDITION_OPTIONS.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="running_distance">走行距離（km）</Label>
        <Input
          id="running_distance"
          type="number"
          step="0.1"
          min="0"
          value={runningDistance}
          onChange={(e) => setRunningDistance(e.target.value)}
          placeholder="例：12.5"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="training_content">練習内容</Label>
        <Textarea
          id="training_content"
          rows={4}
          value={trainingContent}
          onChange={(e) => setTrainingContent(e.target.value)}
          placeholder="例：本800m×5本、ダウンジョグ3km"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="feelings">感想</Label>
        <Textarea
          id="feelings"
          rows={3}
          value={feelings}
          onChange={(e) => setFeelings(e.target.value)}
          placeholder="今日の練習の感想や気分"
        />
      </div>

      <div className="space-y-2">
        <Label>食事写真</Label>

        {/* 既存写真（編集モード） */}
        {existingPhotos.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {existingPhotos.map((photo) => (
              <div key={photo.photo_id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.photo_url}
                  alt="食事写真"
                  className="aspect-square w-full rounded-lg border border-border object-cover"
                />
                {onRemoveExistingPhoto && (
                  <button
                    type="button"
                    onClick={() => onRemoveExistingPhoto(photo)}
                    className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs text-white"
                    aria-label="写真を削除"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 新規追加写真のプレビュー */}
        {photoPreviews.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {photoPreviews.map((preview, i) => (
              <div key={preview} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt="プレビュー"
                  className="aspect-square w-full rounded-lg border border-border object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeNewPhoto(i)}
                  className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs text-white"
                  aria-label="写真を削除"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <label className="flex h-24 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-border text-sm text-muted-foreground transition-colors hover:bg-muted">
          写真を追加
          <input
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />
        </label>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-2">
        {mode === 'new' && !isDemoMode && hasDraft && (
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={restoreDraft}
          >
            下書きを復元
          </Button>
        )}
        {mode === 'new' && !isDemoMode && (
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={saveDraft}
          >
            下書き保存
          </Button>
        )}
        <Button
          type="submit"
          disabled={isSaving}
          className="flex-1 bg-violet-500 text-white hover:bg-violet-600"
        >
          {isSaving
            ? '保存中…'
            : isDemoMode
              ? '保存する（デモでは保存されません）'
              : '保存する'}
        </Button>
      </div>
      </form>
    </>
  );
}
