'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  format,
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
  /** 既存写真の削除（URL文字列） */
  onRemoveExistingPhoto?: (photoUrl: string) => void;
  mode: 'new' | 'edit';
}

interface Draft {
  record_date: string;
  sleep_hours: string;
  fatigue_level: string;
  condition: string;
  running_distance: string;
  training_content: string;
  feelings: string;
}

const DRAFT_KEY = 'training-record-draft';

function loadDraft(): Draft | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(DRAFT_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function RecordForm(props: RecordFormProps) {
  // 新規登録画面では、マウント後に下書きの有無を確認する（SSR対応）
  const [hasDraft, setHasDraft] = useState(false);
  useEffect(() => {
    if (props.mode === 'new' && loadDraft()) {
      setHasDraft(true);
    }
  }, [props.mode]);

  if (hasDraft) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-violet-800">
          保存された下書きがあります。「下書きを復元」ボタンで入力内容を戻せます。
        </div>
        <RecordFormInner {...props} onRestoreDraft={() => setHasDraft(false)} />
      </div>
    );
  }

  return <RecordFormInner {...props} />;
}

function RecordFormInner({
  record,
  existingPhotos = [],
  onRemoveExistingPhoto,
  mode,
  onRestoreDraft,
}: RecordFormProps & { onRestoreDraft?: () => void }) {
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
  const [saving, setSaving] = useState(false);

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
    setPhotos((prev) => [...prev, ...files]);
    setPhotoPreviews((prev) => [
      ...prev,
      ...files.map((f) => URL.createObjectURL(f)),
    ]);
  }

  function removeNewPhoto(index: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setPhotoPreviews((prev) => prev.filter((_, i) => i !== index));
  }

  // 下書きを一時保存する
  function saveDraft() {
    const draft: Draft = {
      record_date: recordDate,
      sleep_hours: sleepHours,
      fatigue_level: fatigueLevel,
      condition: condition,
      running_distance: runningDistance,
      training_content: trainingContent,
      feelings: feelings,
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    alert('下書きを保存しました。');
  }

  // 下書きを復元する
  function restoreDraft() {
    const draft = loadDraft();
    if (!draft) return;
    setRecordDate(draft.record_date || todayStr);
    setSleepHours(draft.sleep_hours ?? '');
    setFatigueLevel(draft.fatigue_level ?? '');
    setCondition(draft.condition ?? '');
    setRunningDistance(draft.running_distance ?? '');
    setTrainingContent(draft.training_content ?? '');
    setFeelings(draft.feelings ?? '');
    onRestoreDraft?.();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!fatigueLevel) {
      setError('疲労度を選択してください。');
      return;
    }
    if (!condition) {
      setError('体調を選択してください。');
      return;
    }

    setSaving(true);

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
      setSaving(false);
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
        setSaving(false);
        return;
      }
    }

    // 成功したら下書きを消す
    localStorage.removeItem(DRAFT_KEY);

    router.replace(`/records/${recordId}`);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="record_date">記録日</Label>
        <Input
          id="record_date"
          type="date"
          value={recordDate}
          onChange={(e) => setRecordDate(e.target.value)}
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
                    onClick={() => onRemoveExistingPhoto(photo.photo_url)}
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
        {onRestoreDraft && (
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={restoreDraft}
          >
            下書きを復元
          </Button>
        )}
        {mode === 'new' && (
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
          disabled={saving}
          className="flex-1 bg-violet-500 text-white hover:bg-violet-600"
        >
          {saving ? '保存中…' : '保存する'}
        </Button>
      </div>
    </form>
  );
}
