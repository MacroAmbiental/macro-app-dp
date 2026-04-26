import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
} from 'firebase/firestore';
import { firestoreCollections } from '../config/firestoreCollections';
import { db } from '../firebaseConfig';
import { Cargo } from '../types/Cargo';

const COLLECTION = firestoreCollections.cargos;

export const useCargos = () => {
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [loading, setLoading] = useState(false);

  const carregar = async () => {
    setLoading(true);
    const snap = await getDocs(collection(db, COLLECTION));
    const lista: Cargo[] = [];
    snap.forEach((registro) =>
      lista.push({ id: registro.id, ...(registro.data() as Cargo) })
    );
    setCargos(lista);
    setLoading(false);
  };

  useEffect(() => {
    void carregar();
  }, []);

  const adicionar = async (cargo: Omit<Cargo, 'id'>) => {
    await addDoc(collection(db, COLLECTION), cargo);
    await carregar();
  };

  const atualizar = async (id: string, cargo: Partial<Cargo>) => {
    await updateDoc(doc(db, COLLECTION, id), cargo);
    await carregar();
  };

  const remover = async (id: string) => {
    await deleteDoc(doc(db, COLLECTION, id));
    await carregar();
  };

  return { cargos, loading, adicionar, atualizar, remover, recarregar: carregar };
};

export const useCargo = useCargos;
