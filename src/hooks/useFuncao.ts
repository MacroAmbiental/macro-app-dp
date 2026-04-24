import { useEffect, useState } from "react";
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { firestoreCollections } from "../config/firestoreCollections";
import { Funcao } from "../types/Funcao";

const COLLECTION = firestoreCollections.funcoes;

export const useFuncoes = () => {
    const [funcoes, setFuncoes] = useState<Funcao[]>([]);
    const [loading, setLoading] = useState(false);

    const carregar = async () => {
        setLoading(true);
        const snap = await getDocs(collection(db, COLLECTION));
        const lista: Funcao[] = [];
        snap.forEach((d) => lista.push({ id: d.id, ...(d.data() as Funcao) }));
        setFuncoes(lista);
        setLoading(false);
    };

    useEffect(() => {
        carregar();
    }, []);

    const adicionar = async (funcao: Omit<Funcao, "id">) => {
        await addDoc(collection(db, COLLECTION), funcao);
        await carregar();
    };

    const atualizar = async (id: string, funcao: Partial<Funcao>) => {
        await updateDoc(doc(db, COLLECTION, id), funcao);
        await carregar();
    };

    const remover = async (id: string) => {
        await deleteDoc(doc(db, COLLECTION, id));
        await carregar();
    };

    return { funcoes, loading, adicionar, atualizar, remover, recarregar: carregar };
};
