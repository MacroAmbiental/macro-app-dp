import { useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDocs, updateDoc } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { firestoreCollections } from "../config/firestoreCollections";
import { Setor } from "../types/Setor";

const COLLECTION = firestoreCollections.setores;

export const useSetores = () => {
    const [setores, setSetores] = useState<Setor[]>([]);
    const [loading, setLoading] = useState(false);

    const carregar = async () => {
        setLoading(true);
        const snap = await getDocs(collection(db, COLLECTION));
        const lista: Setor[] = [];
        snap.forEach((d) => lista.push({ id: d.id, ...(d.data() as Setor) }));
        setSetores(lista);
        setLoading(false);
    };

    useEffect(() => {
        carregar();
    }, []);

    const adicionar = async (setor: Omit<Setor, "id">) => {
        await addDoc(collection(db, COLLECTION), setor);
        await carregar();
    };

    const atualizar = async (id: string, setor: Partial<Setor>) => {
        await updateDoc(doc(db, COLLECTION, id), setor);
        await carregar();
    };

    const remover = async (id: string) => {
        await deleteDoc(doc(db, COLLECTION, id));
        await carregar();
    };

    return { setores, loading, adicionar, atualizar, remover, recarregar: carregar };
};
