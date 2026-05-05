import React, { useState, useEffect } from 'react';
import { db } from './firebase';
import { collection, query, where, orderBy, onSnapshot, addDoc, serverTimestamp, deleteDoc, doc, or } from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Textarea } from './components/ui/textarea';
import { handleFirestoreError, OperationType } from './firestore-error-handler';
import { Pencil, Trash2, ExternalLink, Plus, Minus, X, Check, ChevronDown, ChevronRight, GripVertical } from 'lucide-react';
import { format } from 'date-fns';

interface UpdateRecord {
  id: string;
  demandIndex?: number;
  demandId?: string;
  points: number;
  description: string;
  proofUrl: string;
  createdAt: string;
  updatedAt?: string;
}

interface DemandRecord {
  id: string;
  text: string;
  order: number;
}

export default function DemandCard({ demandRecord, onDelete, onEdit, onDragHandlePointerDown }: { demandRecord: DemandRecord, onDelete?: () => void, onEdit?: () => void, onDragHandlePointerDown?: (e: React.PointerEvent) => void }) {
  const { id: demandId, text: demand } = demandRecord;
  const { isAdmin } = useAuth();
  const [updates, setUpdates] = useState<UpdateRecord[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'+' | '-'>('+');
  
  // Form State
  const [description, setDescription] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // UI State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);

  useEffect(() => {
    let q;
    const parsedId = parseInt(demandId);
    if (!isNaN(parsedId) && parsedId.toString() === demandId) {
      q = query(
        collection(db, 'updates'),
        or(
          where('demandIndex', '==', parsedId),
          where('demandId', '==', demandId)
        ),
        orderBy('createdAt', 'desc')
      );
    } else {
      q = query(
        collection(db, 'updates'),
        where('demandId', '==', demandId),
        orderBy('createdAt', 'desc')
      );
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newUpdates = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
          updatedAt: data.updatedAt?.toDate?.()?.toISOString(),
        } as UpdateRecord;
      });
      setUpdates(newUpdates.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'updates');
    });

    return () => unsubscribe();
  }, [demandId]);

  const totalPoints = updates.reduce((sum, update) => sum + update.points, 0);

  const openModal = (type: '+' | '-') => {
    if (!isAdmin) return;
    setModalType(type);
    setDescription('');
    setProofUrl('');
    setEditingId(null);
    setIsModalOpen(true);
  };

  const openEditModal = (update: UpdateRecord) => {
    if (!isAdmin) return;
    setModalType(update.points > 0 ? '+' : '-');
    setDescription(update.description);
    setProofUrl(update.proofUrl);
    setEditingId(update.id);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !description || !proofUrl) return;

    setIsSubmitting(true);
    const points = modalType === '+' ? 1 : -1;

    let finalUrl = proofUrl.trim();
    if (finalUrl && !/^https?:\/\//i.test(finalUrl)) {
      finalUrl = 'https://' + finalUrl;
    }

    try {
      if (editingId) {
        const existingRecord = updates.find(u => u.id === editingId);
        if(!existingRecord) throw new Error("Record not found");
        
        try {
             await deleteDoc(doc(db, 'updates', editingId));
             await addDoc(collection(db, 'updates'), {
              demandId,
              points,
              description,
              proofUrl: finalUrl,
              createdAt: existingRecord.createdAt ? new Date(existingRecord.createdAt) : serverTimestamp()
             });
             setIsModalOpen(false);
        } catch(delErr) {
             handleFirestoreError(delErr, OperationType.WRITE, 'updates');
        }
      } else {
         await addDoc(collection(db, 'updates'), {
          demandId,
          points,
          description,
          proofUrl: finalUrl,
          createdAt: serverTimestamp()
        });
      }
      setIsModalOpen(false);
    } catch (error) {
       handleFirestoreError(error, OperationType.CREATE, 'updates');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'updates', id));
      setDeleteConfirmId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `updates/${id}`);
    }
  };

  return (
    <div className="bg-slate-900 rounded-xl shadow-sm border border-slate-800 overflow-hidden mb-4">
      {/* Slab Header */}
      <div className="flex items-stretch min-h-[4rem]">
        {/* Drag Handle */}
        {isAdmin && onDragHandlePointerDown && (
          <div 
            className="flex items-center justify-center px-1 bg-slate-900/50 border-r border-slate-800 cursor-grab active:cursor-grabbing text-slate-500 hover:text-slate-300 hover:bg-slate-800/50 transition-colors"
            onPointerDown={onDragHandlePointerDown}
            style={{ touchAction: 'none' }}
          >
            <GripVertical className="w-5 h-5" />
          </div>
        )}
        {/* Score Sidebar */}
        <div className="border-r border-slate-800 px-4 py-2 shrink-0 flex items-center justify-center min-w-[80px]">
          <div className={`text-2xl font-bold ${totalPoints > 0 ? 'text-green-500' : totalPoints < 0 ? 'text-red-500' : 'text-slate-200'}`}>
            {totalPoints > 0 ? `+${totalPoints}` : totalPoints}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="p-4 flex-grow min-w-0 flex items-center">
          <h3 className="text-sm md:text-base font-medium text-slate-100 leading-relaxed">{demand}</h3>
        </div>

        {/* Actions */}
        {isAdmin && (
          <div className="flex shrink-0 px-4 gap-2 border-l border-slate-800 items-center bg-slate-950/30">
            <Button onClick={() => openModal('+')} variant="outline" className="w-8 h-8 p-0 rounded bg-green-950/30 text-green-500 border-green-900/50 hover:bg-green-900/50 hover:text-green-400 shadow-sm">
              <Plus className="w-4 h-4" />
            </Button>
            <Button onClick={() => openModal('-')} variant="outline" className="w-8 h-8 p-0 rounded bg-red-950/30 text-red-500 border-red-900/50 hover:bg-red-900/50 hover:text-red-400 shadow-sm">
              <Minus className="w-4 h-4" />
            </Button>
            {onEdit && (
              <Button 
                onClick={onEdit} 
                variant="outline" 
                className="w-8 h-8 p-0 ml-2 rounded bg-slate-800 text-slate-400 border-slate-700 hover:bg-blue-950/50 hover:text-blue-400 hover:border-blue-900/50 shadow-sm"
                title="Edit Demand"
              >
                <Pencil className="w-4 h-4" />
              </Button>
            )}
            {onDelete && (
              <Button 
                onClick={onDelete} 
                variant="outline" 
                className="w-8 h-8 p-0 ml-2 rounded bg-slate-800 text-slate-400 border-slate-700 hover:bg-red-950/50 hover:text-red-400 hover:border-red-900/50 shadow-sm"
                title="Delete Demand"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        )}
      </div>

      {/* History Section */}
      <div className="border-t border-slate-800 px-4 py-2 bg-slate-900/30">
        <button 
          onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
          className="flex items-center text-xs font-semibold text-slate-500 hover:text-slate-400 uppercase tracking-wider transition-colors focus:outline-none w-full text-left"
        >
          <span className="mr-1">History</span>
          {isHistoryExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        </button>
        
        {isHistoryExpanded && (
          <div className="space-y-2 mt-3 mb-2">
            {updates.length === 0 ? (
               <div className="text-xs text-slate-600 italic px-2">No history recorded yet.</div>
            ) : (
                updates.map((update) => (
                  <div key={update.id} className={`p-3 rounded-lg border flex flex-col md:flex-row md:items-start justify-between gap-3 ${update.points > 0 ? 'bg-green-950/20 border-green-900/30' : 'bg-red-950/20 border-red-900/30'}`}>
                    <div className="flex-grow min-w-0 pr-4">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${update.points > 0 ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'}`}>
                          {update.points > 0 ? '+1 Point' : '-1 Point'}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {format(new Date(update.createdAt), 'MMM d, yyyy h:mm a')}
                        </span>
                      </div>
                      <p className="text-slate-300 text-xs mb-2 leading-relaxed">{update.description}</p>
                      <a href={update.proofUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-[10px] text-blue-400 hover:text-blue-300 hover:underline">
                        <ExternalLink className="w-3 h-3 mr-1" /> View Source
                      </a>
                    </div>
                    
                    {isAdmin && (
                      <div className="shrink-0 flex items-start self-end md:self-start">
                        <div className="flex gap-1 items-center">
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:text-blue-400 hover:bg-slate-800" onClick={() => openEditModal(update)}>
                            <Pencil className="w-3 h-3" />
                          </Button>
                          {deleteConfirmId === update.id ? (
                            <>
                              <Button variant="ghost" size="sm" className="h-7 text-green-400 hover:bg-slate-800 px-2 font-bold" onClick={() => handleDelete(update.id)}>Yes</Button>
                              <Button variant="ghost" size="sm" className="h-7 text-slate-500 hover:bg-slate-800 px-2" onClick={() => setDeleteConfirmId(null)}>No</Button>
                            </>
                          ) : (
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:text-red-400 hover:bg-slate-800" onClick={() => setDeleteConfirmId(update.id)}>
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))
            )}
          </div>
        )}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-slate-900 rounded-xl shadow-2xl border border-slate-800 w-full max-w-lg overflow-hidden">
            <div className={`p-4 border-b border-slate-800 flex justify-between items-center ${modalType === '+' ? 'bg-green-950/30' : 'bg-red-950/30'}`}>
              <h3 className="font-semibold text-lg flex items-center text-slate-200">
                {modalType === '+' ? <Plus className="w-5 h-5 mr-2 text-green-500" /> : <Minus className="w-5 h-5 mr-2 text-red-500" />}
                {editingId ? 'Edit Record' : `Record ${modalType === '+' ? 'Fulfillment' : 'Failure'}`}
              </h3>
              <Button variant="ghost" size="icon" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </Button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Reason / Description</label>
                <Textarea 
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={`Explain why this demand was ${modalType === '+' ? 'met' : 'violated'}...`}
                  className="bg-slate-950 border-slate-800 text-slate-200 placeholder:text-slate-600 focus-visible:ring-slate-700 text-sm"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Proof URL (News link)</label>
                <Input 
                  type="text"
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  placeholder="news-site.com/article..."
                  className="bg-slate-950 border-slate-800 text-slate-200 placeholder:text-slate-600 focus-visible:ring-slate-700 text-sm"
                  required
                />
              </div>
              
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <Button type="button" variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting} className={modalType === '+' ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-red-600 hover:bg-red-700 text-white'}>
                  {isSubmitting ? 'Saving...' : 'Save Record'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
