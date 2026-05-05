import React, { useState, useEffect, useRef } from 'react';
import { AuthProvider, useAuth } from './AuthContext';
import AdminLogin from './AdminLogin';
import DemandCard from './DemandCard';
import { DEMANDS } from './constants';
import { Activity, Search, Plus, X } from 'lucide-react';
import { db } from './firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, setDoc, deleteDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from './firestore-error-handler';
import { Input } from './components/ui/input';
import { Button } from './components/ui/button';
import { Textarea } from './components/ui/textarea';
import { Reorder, useDragControls, motion, AnimatePresence } from 'motion/react';

interface DemandRecord {
  id: string;
  text: string;
  order: number;
}

interface SortableDemandRowProps {
  key?: string | number;
  demand: DemandRecord;
  isAdmin: boolean;
  isSearching: boolean;
  confirmDeleteDemandId: string | null;
  onRemoveDemand: (id: string) => void;
  setConfirmDeleteDemandId: (id: string | null) => void;
  setEditDemandId: (id: string) => void;
  setEditDemandText: (text: string) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}

function SortableDemandRow({ 
  demand, 
  isAdmin, 
  isSearching, 
  confirmDeleteDemandId, 
  onRemoveDemand, 
  setConfirmDeleteDemandId, 
  setEditDemandId, 
  setEditDemandText,
  onDragStart,
  onDragEnd
}: SortableDemandRowProps) {
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      value={demand}
      className={`relative group ${isSearching ? 'pointer-events-none' : ''}`}
      dragListener={false}
      dragControls={dragControls}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      whileDrag={{ scale: 1.02, zIndex: 50, opacity: 0.95 }}
      transition={{ duration: 0.2 }}
    >
      <div className={isSearching ? 'pointer-events-auto' : ''}>
        {isAdmin && confirmDeleteDemandId === demand.id && (
          <div className="absolute top-2 right-2 z-10 flex opacity-100 bg-slate-900 border border-red-900 rounded overflow-hidden shadow-lg">
             <Button variant="ghost" size="sm" onClick={() => onRemoveDemand(demand.id)} className="h-8 rounded-none bg-red-900/50 text-red-100 hover:bg-red-800 hover:text-white transition-colors">Yes, Delete</Button>
             <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteDemandId(null)} className="h-8 rounded-none text-slate-300 hover:bg-slate-800 transition-colors">Cancel</Button>
          </div>
        )}
        <DemandCard 
           demandRecord={demand} 
           onDelete={() => setConfirmDeleteDemandId(demand.id)} 
           onEdit={() => {
             setEditDemandId(demand.id);
             setEditDemandText(demand.text);
           }}
           onDragHandlePointerDown={!isSearching ? (e) => dragControls.start(e) : undefined}
        />
      </div>
    </Reorder.Item>
  );
}

function Dashboard() {
  const { isAdmin } = useAuth();
  const [demands, setDemands] = useState<DemandRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  
  const [isAdding, setIsAdding] = useState(false);
  const [newDemandText, setNewDemandText] = useState('');
  const [confirmDeleteDemandId, setConfirmDeleteDemandId] = useState<string | null>(null);
  const [editDemandId, setEditDemandId] = useState<string | null>(null);
  const [editDemandText, setEditDemandText] = useState('');
  const [localDemands, setLocalDemands] = useState<DemandRecord[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const localDemandsRef = useRef<DemandRecord[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'demands'), orderBy('order', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedDemands = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as DemandRecord[];
      
      setDemands(fetchedDemands);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'demands');
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleInitialize = async () => {
    if (!isAdmin) return;
    try {
      setLoading(true);
      for (let i = 0; i < DEMANDS.length; i++) {
        const dRef = doc(db, 'demands', i.toString());
        await setDoc(dRef, {
          text: DEMANDS[i],
          order: i,
          createdAt: serverTimestamp()
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'demands');
    } finally {
      setLoading(false);
    }
  };

  const handleAddDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !newDemandText.trim()) return;
    
    try {
      await addDoc(collection(db, 'demands'), {
        text: newDemandText.trim(),
        order: demands.length,
        createdAt: serverTimestamp()
      });
      setNewDemandText('');
      setIsAdding(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'demands');
    }
  };

  const handleRemoveDemand = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'demands', id));
      setConfirmDeleteDemandId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `demands/${id}`);
    }
  };

  const handleEditDemandSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !editDemandId || !editDemandText.trim()) return;
    try {
      await updateDoc(doc(db, 'demands', editDemandId), {
        text: editDemandText.trim()
      });
      setEditDemandId(null);
      setEditDemandText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `demands/${editDemandId}`);
    }
  };

  useEffect(() => {
    if (!isDragging) {
      setLocalDemands(demands);
    }
  }, [demands, isDragging]);

  useEffect(() => {
    localDemandsRef.current = localDemands;
  }, [localDemands]);

  const handleReorderLocal = (newOrder: DemandRecord[]) => {
    if (isDragging) {
      setLocalDemands(newOrder);
    }
  };

  const handleDragEnd = async () => {
    setIsDragging(false);
    if (!isAdmin) return;
    
    try {
      const batch = writeBatch(db);
      localDemandsRef.current.forEach((demand, index) => {
        if (demand.order !== index) {
          batch.update(doc(db, 'demands', demand.id), { order: index });
        }
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'demands');
      setLocalDemands(demands);
    }
  };

  const isSearching = searchQuery.trim().length > 0;
  const filteredDemands = demands.filter(d => 
    d.text.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const displayDemands = isSearching ? filteredDemands : localDemands;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 selection:bg-slate-800 selection:text-white">
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-col md:flex-row md:justify-between items-center gap-4">
          <div className="flex items-center gap-3 w-full md:w-auto overflow-hidden">
            <div className="bg-orange-500 p-2 rounded-lg text-white shrink-0">
              <Activity className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg md:text-xl font-bold tracking-tight text-slate-100 truncate">PORIBORTON TRACKER</h1>
            </div>
          </div>
          <div className="w-full md:w-auto overflow-x-auto whitespace-nowrap hide-scrollbar">
            <AdminLogin />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 py-8 overflow-hidden">
        <div className="mb-10 flex flex-col items-center justify-center relative w-full">
          <p className="text-xl md:text-2xl lg:text-3xl font-bold tracking-widest text-center uppercase font-sans bg-gradient-to-r from-orange-400 via-white to-green-500 text-transparent bg-clip-text">
            NO LIE CAN LIVE FOREVER
          </p>
        </div>

        <div className="mb-6">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-slate-900/50 p-4 rounded-xl border border-slate-800">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-5 h-5" />
              <Input 
                type="text" 
                placeholder="Search demands..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-slate-950 border-slate-800 text-slate-200 placeholder:text-slate-600 focus-visible:ring-slate-700 text-sm md:text-base"
              />
            </div>
            
            {isAdmin && !isAdding && (
              <Button onClick={() => setIsAdding(true)} className="w-full sm:w-auto whitespace-nowrap bg-blue-600 hover:bg-blue-700 text-white border-0">
                <Plus className="w-4 h-4 mr-2" /> Add Demand
              </Button>
            )}
          </div>

          {isAdmin && isAdding && (
            <form onSubmit={handleAddDemand} className="mt-4 p-5 border border-blue-900/50 bg-blue-950/20 rounded-xl shadow-inner">
              <h3 className="font-semibold text-sm mb-3 text-blue-400">Add New Demand</h3>
              <Textarea 
                value={newDemandText}
                onChange={(e) => setNewDemandText(e.target.value)}
                placeholder="Describe the demand..."
                className="mb-4 bg-slate-950 border-slate-800 text-slate-200 placeholder:text-slate-600 focus-visible:ring-blue-900"
                required
              />
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white" onClick={() => setIsAdding(false)}>Cancel</Button>
                <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">Save Demand</Button>
              </div>
            </form>
          )}
        </div>

        {!loading && demands.length === 0 && (
          <div className="text-center p-12 bg-slate-900 rounded-xl border border-slate-800 shadow-sm">
            <p className="text-slate-400 mb-4">No demands found in the database.</p>
            {isAdmin && (
              <Button onClick={handleInitialize} size="lg" className="bg-blue-600 hover:bg-blue-700 text-white">Initialize Default Demands</Button>
            )}
          </div>
        )}

        <Reorder.Group axis="y" values={displayDemands} onReorder={isSearching ? () => {} : handleReorderLocal} className="space-y-4">
          {displayDemands.map((demand) => (
             <SortableDemandRow 
                key={demand.id}
                demand={demand}
                isAdmin={isAdmin}
                isSearching={isSearching}
                confirmDeleteDemandId={confirmDeleteDemandId}
                onRemoveDemand={handleRemoveDemand}
                setConfirmDeleteDemandId={setConfirmDeleteDemandId}
                setEditDemandId={setEditDemandId}
                setEditDemandText={setEditDemandText}
                onDragStart={() => setIsDragging(true)}
                onDragEnd={handleDragEnd}
             />
          ))}
        </Reorder.Group>
        {!loading && demands.length > 0 && displayDemands.length === 0 && (
          <div className="text-center p-8 text-slate-500 bg-slate-900 rounded-xl border border-slate-800">
            No demands match your search.
          </div>
        )}
      </main>

      {isAdmin && editDemandId && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-slate-900 rounded-xl shadow-2xl border border-slate-800 w-full max-w-lg overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/30">
              <h3 className="font-semibold text-lg flex items-center text-slate-200">
                Edit Demand
              </h3>
              <Button variant="ghost" size="icon" onClick={() => setEditDemandId(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </Button>
            </div>
            <form onSubmit={handleEditDemandSubmit} className="p-6 space-y-4">
              <div>
                <Textarea 
                  value={editDemandText}
                  onChange={(e) => setEditDemandText(e.target.value)}
                  placeholder="Describe the demand..."
                  className="bg-slate-950 border-slate-800 text-slate-200 placeholder:text-slate-600 focus-visible:ring-blue-900"
                  required
                />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <Button type="button" variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white" onClick={() => setEditDemandId(null)}>Cancel</Button>
                <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">Save Changes</Button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      <footer className="bg-slate-950 border-t border-slate-900 mt-12 py-8 text-center text-slate-500 text-xs">
        <p className="max-w-xl mx-auto px-4">
          THE MANDATE OF THE PEOPLE COMES WITH RESPONSIBILITY
        </p>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Dashboard />
    </AuthProvider>
  );
}
