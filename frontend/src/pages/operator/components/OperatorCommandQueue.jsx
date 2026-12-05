import { useState } from 'react';
import { operatorApi } from '../../../api/services/operator.api';
import { useAuth } from '../../../hooks/useAuth';

const COMMAND_PRESETS = [
  {
    id: 'WARN_PLAYER',
    adminOnly: false,
    paramKey: 'message',
    paramType: 'text',
    placeholder: { vi: 'Nội dung cảnh cáo gửi vào chat...', en: 'Warning message...' },
    label: { vi: 'GỬI CẢNH CÁO IN-GAME', en: 'SEND WARNING' },
  },
  {
    id: 'MUTE_PLAYER',
    adminOnly: false,
    paramKey: 'minutes',
    paramType: 'number',
    placeholder: { vi: 'Số phút cấm chat (vd: 60)', en: 'Minutes (e.g. 60)' },
    label: { vi: 'CẤM CHAT TẠM THỜI (MUTE)', en: 'MUTE PLAYER' },
  },
  {
    id: 'UNMUTE_PLAYER',
    adminOnly: false,
    paramKey: null,
    label: { vi: 'GỠ CẤM CHAT (UNMUTE)', en: 'UNMUTE PLAYER' },
  },
  {
    id: 'KICK_PLAYER',
    adminOnly: false,
    paramKey: 'message',
    paramType: 'text',
    placeholder: { vi: 'Lý do đuổi khỏi server...', en: 'Kick message...' },
    label: { vi: 'ĐUỔI KHỎI SERVER (KICK)', en: 'KICK PLAYER' },
  },
  {
    id: 'FREEZE_PLAYER',
    adminOnly: false,
    paramKey: 'frozen',
    paramType: 'boolean',
    label: { vi: 'ĐÓNG BĂNG / MỞ ĐÓNG BĂNG', en: 'TOGGLE FREEZE' },
  },
  {
    id: 'EXTEND_WAYSTONE_TAX',
    adminOnly: false,
    paramKey: 'days',
    paramType: 'number',
    placeholder: { vi: 'Số ngày gia hạn thuế (vd: 3)', en: 'Days to extend (e.g. 3)' },
    label: { vi: 'GIA HẠN THUẾ WAYSTONE', en: 'EXTEND WAYSTONE TAX' },
  },
  {
    id: 'SEND_COMPENSATION',
    adminOnly: false,
    paramKey: 'coins',
    paramType: 'number',
    placeholder: { vi: 'Số Copper bồi thường (vd: 1024)', en: 'Coins in copper' },
    label: { vi: 'GỬI TIỀN BỒI THƯỜNG', en: 'SEND COMPENSATION' },
  },
  {
    id: 'FORCE_SAVE',
    adminOnly: false,
    paramKey: null,
    label: { vi: 'ÉP LƯU DỮ LIỆU NGAY', en: 'FORCE SAVE DATA' },
  },
  {
    id: 'ADJUST_COINS',
    adminOnly: true,
    paramKey: 'coins',
    paramType: 'number',
    placeholder: { vi: 'Số Copper (+ cộng / - trừ, vd: -4096)', en: 'Copper delta (e.g. -4096)' },
    label: { vi: 'CỘNG / TRỪ TIỀN TỆ [ADMIN]', en: 'ADJUST COINS [ADMIN]' },
  },
  {
    id: 'GIVE_ITEM',
    adminOnly: true,
    paramKey: 'itemSpec',
    paramType: 'text',
    placeholder: { vi: 'item_id:số_lượng (vd: upgrade_stone:10)', en: 'item_id:amount' },
    label: { vi: 'PHÁT VẬT PHẨM RPG [ADMIN]', en: 'GIVE RPG ITEM [ADMIN]' },
  },
  {
    id: 'BAN_PLAYER',
    adminOnly: true,
    paramKey: 'minutes',
    paramType: 'number',
    placeholder: { vi: 'Số phút khóa (0 = vĩnh viễn)', en: 'Ban minutes (0 = permanent)' },
    label: { vi: 'KHÓA TÀI KHOẢN (BAN) [ADMIN]', en: 'BAN PLAYER [ADMIN]' },
  },
  {
    id: 'UNBAN_PLAYER',
    adminOnly: true,
    paramKey: null,
    label: { vi: 'MỞ KHÓA TÀI KHOẢN [ADMIN]', en: 'UNBAN PLAYER [ADMIN]' },
  },
];

export default function OperatorCommandQueue({
  targetUsername,
  onActionSuccess,
  lang = 'vi',
}) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [actionType, setActionType] = useState('WARN_PLAYER');
  const [actionParam, setActionParam] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [confirmingAction, setConfirmingAction] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const availableCommands = COMMAND_PRESETS.filter((c) => !c.adminOnly || isAdmin);
  const currentCmdDef =
    availableCommands.find((c) => c.id === actionType) || availableCommands[0];

  const buildCommandPayload = () => {
    if (!currentCmdDef?.paramKey) return {};
    if (currentCmdDef.paramType === 'number') {
      return { [currentCmdDef.paramKey]: Number(actionParam || 0) };
    }
    if (currentCmdDef.paramType === 'boolean') {
      return { frozen: actionParam !== 'false' };
    }
    if (currentCmdDef.paramKey === 'itemSpec') {
      const [itemId, amtStr] = String(actionParam).split(':');
      return {
        itemId: (itemId || '').trim(),
        amount: Math.max(1, Number(amtStr) || 1),
      };
    }
    return { [currentCmdDef.paramKey]: String(actionParam || '').trim() };
  };

  const handleDispatchAction = async () => {
    if (!targetUsername || !actionReason.trim()) return;

    const sendAction =
      operatorApi.dispatchPlayerAction ||
      operatorApi.executePlayerAction ||
      operatorApi.enqueueAction;

    if (typeof sendAction !== 'function') {
      setActionFeedback({
        ok: false,
        text: 'MISSING_OPERATOR_ACTION_API',
      });
      setConfirmingAction(false);
      return;
    }

    setActionSubmitting(true);
    setActionFeedback(null);
    try {
      await sendAction(targetUsername, {
        action: actionType,
        payload: buildCommandPayload(),
        reason: actionReason.trim(),
      });
      setActionFeedback({
        ok: true,
        text:
          lang === 'vi'
            ? `Đã đẩy lệnh [${actionType}] vào hàng đợi thực thi cho ${targetUsername}.`
            : `Queued [${actionType}] command for ${targetUsername}.`,
      });
      setConfirmingAction(false);
      setActionParam('');
      setActionReason('');
      onActionSuccess?.();
    } catch (err) {
      setActionFeedback({
        ok: false,
        text: err?.message || 'ACTION_DISPATCH_FAILED',
      });
      setConfirmingAction(false);
    } finally {
      setActionSubmitting(false);
    }
  };

  return (
    <div className="space-y-3 border-2 border-border-strong bg-surface p-4 font-mono text-xs">
      <div className="border-b border-border-subtle pb-2 font-bold uppercase text-accent-crimson">
        [COMMAND QUEUE // {lang === 'vi' ? 'HÀNG ĐỢI LỆNH SERVER' : 'SERVER COMMANDS'}]
      </div>

      <div>
        <label className="mb-1 block text-[10px] font-bold uppercase text-ink-secondary">
          {lang === 'vi' ? 'LOẠI HÀNH ĐỘNG' : 'ACTION TYPE'}
        </label>
        <select
          value={actionType}
          onChange={(e) => {
            setActionType(e.target.value);
            setActionParam('');
            setConfirmingAction(false);
          }}
          className="w-full border border-border-strong bg-canvas px-2.5 py-1.5 text-xs font-bold text-ink-primary"
        >
          {availableCommands.map((cmd) => (
            <option key={cmd.id} value={cmd.id}>
              [{cmd.id}] — {cmd.label[lang]}
            </option>
          ))}
        </select>
      </div>

      {currentCmdDef?.paramKey && (
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase text-ink-secondary">
            {lang === 'vi' ? 'THAM SỐ LỆNH' : 'COMMAND PARAMETER'}
          </label>
          {currentCmdDef.paramType === 'boolean' ? (
            <select
              value={actionParam || 'true'}
              onChange={(e) => setActionParam(e.target.value)}
              className="w-full border border-border-strong bg-canvas px-2.5 py-1.5 text-xs font-bold text-ink-primary"
            >
              <option value="true">
                {lang === 'vi' ? 'BẬT ĐÓNG BĂNG (FREEZE)' : 'FREEZE = TRUE'}
              </option>
              <option value="false">
                {lang === 'vi' ? 'GỠ ĐÓNG BĂNG (UNFREEZE)' : 'FREEZE = FALSE'}
              </option>
            </select>
          ) : (
            <input
              type={currentCmdDef.paramType === 'number' ? 'number' : 'text'}
              value={actionParam}
              onChange={(e) => setActionParam(e.target.value)}
              placeholder={currentCmdDef.placeholder?.[lang] || ''}
              className="w-full border border-border-strong bg-canvas px-2.5 py-1.5 text-xs text-ink-primary"
            />
          )}
        </div>
      )}

      <div>
        <label className="mb-1 block text-[10px] font-bold uppercase text-ink-secondary">
          {lang === 'vi' ? 'LÝ DO GHI LOG AUDIT (BẮT BUỘC)' : 'AUDIT LOG REASON (REQUIRED)'}
        </label>
        <input
          type="text"
          value={actionReason}
          onChange={(e) => setActionReason(e.target.value)}
          placeholder="vd: RMT nghi vấn giao dịch #..."
          className="w-full border border-border-strong bg-canvas px-2.5 py-1.5 text-xs text-ink-primary"
        />
      </div>

      {actionFeedback && (
        <div
          className={`border p-2 text-[11px] font-bold ${
            actionFeedback.ok
              ? 'border-accent-emerald bg-canvas text-accent-emerald'
              : 'border-accent-crimson bg-canvas text-accent-crimson'
          }`}
        >
          [{actionFeedback.text}]
        </div>
      )}

      {!confirmingAction ? (
        <button
          type="button"
          disabled={!actionReason.trim()}
          onClick={() => setConfirmingAction(true)}
          className="w-full border border-border-strong bg-ink-primary py-2 font-bold text-white hover:bg-accent-crimson disabled:opacity-40"
        >
          [{lang === 'vi' ? 'CHUẨN BỊ THỰC THI LỆNH' : 'STAGE COMMAND'}]
        </button>
      ) : (
        <div className="space-y-2 border border-accent-crimson bg-canvas p-2.5">
          <div className="text-[11px] font-bold text-accent-crimson">
            {lang === 'vi'
              ? `XÁC NHẬN ĐẨY LỆNH [${actionType}] CHO ${targetUsername}?`
              : `CONFIRM DISPATCH [${actionType}] TO ${targetUsername}?`}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={actionSubmitting}
              onClick={handleDispatchAction}
              className="flex-1 border border-border-strong bg-accent-crimson py-1.5 font-bold text-white disabled:opacity-40"
            >
              {actionSubmitting ? '[SENDING...]' : '[CONFIRM EXECUTE]'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingAction(false)}
              className="border border-border-strong bg-surface px-3 py-1.5 font-bold hover:bg-subheader"
            >
              [CANCEL]
            </button>
          </div>
        </div>
      )}
    </div>
  );
}