import { FormEvent, useState } from 'react';
import { Plus, Search, Send, Trash2, X } from 'lucide-react';
import type { SupportTicket, TicketPriority, TicketStatus } from '../types/helpdesk';
import { api, formatRelativeTime } from '../lib/api';

interface TicketsViewProps {
  tickets: SupportTicket[];
  selectedTicketId: string | null;
  onSelectTicket: (id: string | null) => void;
  onTicketsChange: (tickets: SupportTicket[]) => void;
  onDataUpdated: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  adminName: string;
}

const STATUS_OPTIONS: Array<'All' | TicketStatus> = [
  'All',
  'Open',
  'In Progress',
  'Resolved',
  'Closed',
];

export function TicketsView({
  tickets,
  selectedTicketId,
  onSelectTicket,
  onTicketsChange,
  onDataUpdated,
  onNotify,
  adminName,
}: TicketsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | TicketStatus>('All');
  const [search, setSearch] = useState('');
  const [replyText, setReplyText] = useState('');
  const [updating, setUpdating] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SupportTicket['category']>('Technical');
  const [priority, setPriority] = useState<TicketPriority>('Medium');
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentId, setStudentId] = useState('');

  const filtered = tickets.filter((t) => {
    if (statusFilter !== 'All' && t.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.id.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q) ||
      t.studentName.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    );
  });

  const activeTicket =
    tickets.find((t) => t.id === selectedTicketId) ?? filtered[0] ?? null;

  const statusColor = (status: TicketStatus) => {
    if (status === 'Open') return 'text-rose-600 dark:text-[#EF4444]';
    if (status === 'In Progress') return 'text-amber-600 dark:text-[#F59E0B]';
    if (status === 'Resolved') return 'text-emerald-600 dark:text-[#22C55E]';
    return 'text-slate-500 dark:text-[#94A3B8]';
  };

  const handleUpdate = async (patch: { status?: TicketStatus; priority?: TicketPriority; replyMessage?: string }) => {
    if (!activeTicket) return;
    setUpdating(true);
    try {
      const updated = await api.updateTicket(activeTicket.id, {
        ...patch,
        author: adminName,
      });
      onTicketsChange(tickets.map((t) => (t.id === updated.id ? updated : t)));
      if (patch.replyMessage) setReplyText('');
      onDataUpdated();
      onNotify(
        patch.replyMessage ? 'Reply sent to ticket.' : `Ticket ${updated.id} updated.`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteTicket(id);
      const next = tickets.filter((t) => t.id !== id);
      onTicketsChange(next);
      if (selectedTicketId === id) onSelectTicket(null);
      onDataUpdated();
      onNotify('Ticket removed.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete ticket.', 'error');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    try {
      const created = await api.createTicket({
        subject: subject.trim(),
        description: description.trim(),
        category,
        priority,
        studentName: studentName.trim() || 'Student User',
        studentEmail: studentEmail.trim() || 'student@dataalcott.edu',
        studentId: studentId.trim() || 'DAS-STUDENT',
      });
      onTicketsChange([created, ...tickets]);
      onSelectTicket(created.id);
      setCreateOpen(false);
      setSubject('');
      setDescription('');
      setStudentName('');
      setStudentEmail('');
      setStudentId('');
      onDataUpdated();
      onNotify(`Ticket ${created.id} created.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create ticket.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {STATUS_OPTIONS.map((status) => {
            const count =
              status === 'All'
                ? tickets.length
                : tickets.filter((t) => t.status === status).length;
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'bg-[#7C5CFC] text-white'
                    : 'bg-white dark:bg-[#151E2E] text-slate-600 dark:text-[#94A3B8] border border-slate-200 dark:border-[#263247] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                {status} <span className="opacity-75 tabular-nums ml-1">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative w-[190px] sm:w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tickets..."
              className="w-full h-9 pl-8 pr-3 text-xs rounded-lg bg-white dark:bg-[#151E2E] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
            />
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 px-3.5 rounded-lg text-xs font-semibold text-white bg-[#7C5CFC] hover:bg-[#6A48F5] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Ticket
          </button>
        </div>
      </div>

      {/* Master-Detail Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 min-h-[540px]">
        {/* Ticket Queue List */}
        <div className="surface-card xl:col-span-5 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#263247] text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Ticket Queue ({filtered.length})
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#263247] max-h-[600px]">
            {filtered.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] py-12 text-center">
                No tickets match your current filter.
              </p>
            ) : (
              filtered.map((t) => {
                const isSelected = activeTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTicket(t.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors ${
                      isSelected
                        ? 'bg-[#7C5CFC]/10 dark:bg-[#7C5CFC]/15'
                        : 'hover:bg-slate-50 dark:hover:bg-[#101625]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                      <span className="font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
                        {t.id} · {t.priority}
                      </span>
                      <span className={`font-medium ${statusColor(t.status)}`}>
                        {t.status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                      {t.subject}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#94A3B8] mt-1">
                      <span className="truncate">{t.studentName} · {t.category}</span>
                      <span className="tabular-nums shrink-0">{formatRelativeTime(t.updatedAt)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Ticket Detail Pane */}
        <div className="surface-card xl:col-span-7 flex flex-col overflow-hidden">
          {!activeTicket ? (
            <div className="flex-1 flex items-center justify-center p-12 text-center">
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Select a ticket from the queue to inspect details, update status, or send a reply.
              </p>
            </div>
          ) : (
            <>
              <div className="p-5 border-b border-slate-200 dark:border-[#263247] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-[#7C5CFC] dark:text-[#00D4FF] tabular-nums">
                      {activeTicket.id} · {activeTicket.category}
                    </p>
                    <h3 className="font-display font-semibold text-lg text-slate-900 dark:text-[#F8FAFC] mt-1">
                      {activeTicket.subject}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1 tabular-nums">
                      {activeTicket.studentName} ({activeTicket.studentId}) · {activeTicket.studentEmail}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete ticket"
                    onClick={() => handleDelete(activeTicket.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-[#101625]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 dark:text-[#94A3B8]">Status:</span>
                    <select
                      value={activeTicket.status}
                      disabled={updating}
                      onChange={(e) => handleUpdate({ status: e.target.value as TicketStatus })}
                      className="h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                    >
                      {(['Open', 'In Progress', 'Resolved', 'Closed'] as TicketStatus[]).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 dark:text-[#94A3B8]">Priority:</span>
                    <select
                      value={activeTicket.priority}
                      disabled={updating}
                      onChange={(e) => handleUpdate({ priority: e.target.value as TicketPriority })}
                      className="h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                    >
                      {(['Low', 'Medium', 'High', 'Urgent'] as TicketPriority[]).map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#101625] border border-slate-200 dark:border-[#263247]">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5">
                    Submitted Request
                  </p>
                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {activeTicket.description}
                  </p>
                </div>

                {activeTicket.replies.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                      Activity & Replies
                    </p>
                    {activeTicket.replies.map((rep) => (
                      <div
                        key={rep.id}
                        className={`p-3.5 rounded-xl border text-xs ${
                          rep.role === 'admin'
                            ? 'bg-[#7C5CFC]/8 dark:bg-[#7C5CFC]/12 border-[#7C5CFC]/30'
                            : 'bg-slate-50 dark:bg-[#0D1320] border-slate-200 dark:border-[#263247]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                            {rep.author}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {formatRelativeTime(rep.timestamp)}
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                          {rep.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!replyText.trim()) return;
                  handleUpdate({ replyMessage: replyText.trim() });
                }}
                className="p-4 border-t border-slate-200 dark:border-[#263247] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Add an admin response or resolution note..."
                  className="flex-1 h-9 px-3 text-xs rounded-lg bg-slate-100 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || updating}
                  className="h-9 px-4 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  Reply
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Create Ticket Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="surface-card w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
                Create Support Ticket
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-[#F8FAFC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <input
                required
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ticket subject"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
              />
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the student issue..."
                className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
                  className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247]"
                >
                  {[
                    'Admissions',
                    'Courses',
                    'Fees & Scholarships',
                    'Examinations',
                    'Hostel & Dining',
                    'Library Services',
                    'Placements & Careers',
                    'Campus Facilities',
                    'General & Contact',
                    'Technical',
                    'Other',
                  ].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TicketPriority)}
                  className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247]"
                >
                  {(['Low', 'Medium', 'High', 'Urgent'] as TicketPriority[]).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Student name"
                  className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247]"
                />
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="Student ID"
                  className="h-9 px-3 font-mono rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247]"
                />
              </div>
              <input
                type="email"
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                placeholder="student@dataalcott.edu"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247]"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-3.5 py-2 rounded-lg font-medium text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#101625]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg font-semibold text-white bg-[#7C5CFC] hover:bg-[#6A48F5]"
                >
                  Create Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
