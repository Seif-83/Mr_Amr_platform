import { useState, useEffect, useCallback, useRef } from 'react';
import { ref, set, push, remove, get, update, query, orderByChild, orderByKey, equalTo, limitToLast, endBefore } from 'firebase/database';
import { db, auth } from './firebase';

export interface Student {
    id: string;
    name: string;
    phone: string;
    level: string;
    loginDate: string;
    lastSeen: string;
}

const DB_PATH = 'students';
const DEFAULT_PAGE_SIZE = 20;

export function useStudentStore(options: { autoListen?: boolean; pageSize?: number } = {}) {
    const { autoListen = false, pageSize = DEFAULT_PAGE_SIZE } = options;
    const [students, setStudents] = useState<Student[]>([]);
    const [totalCount, setTotalCount] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(autoListen);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const cursorKeyRef = useRef<string | null>(null);
    const allStudentsCacheRef = useRef<Student[] | null>(null);

    const fetchTotalCount = useCallback(async () => {
        try {
            const baseUrl = db.app.options.databaseURL?.replace(/\/$/, '');
            if (!baseUrl) return;
            const token = await auth.currentUser?.getIdToken().catch(() => undefined);
            const authParam = token ? `auth=${encodeURIComponent(token)}&` : '';
            const res = await fetch(`${baseUrl}/${DB_PATH}.json?${authParam}shallow=true`);
            if (!res.ok) return;
            const data = await res.json();
            if (data && typeof data === 'object') {
                setTotalCount(Object.keys(data).length);
            } else {
                setTotalCount(0);
            }
        } catch {
            // ignore if shallow query is unavailable
        }
    }, []);

    const fetchPage = useCallback(async (reset = false) => {
        if (reset) {
            setIsLoading(true);
            cursorKeyRef.current = null;
        } else {
            if (!cursorKeyRef.current) return;
            setIsLoadingMore(true);
        }

        try {
            const dbRef = ref(db, DB_PATH);
            const pageQuery = reset || !cursorKeyRef.current
                ? query(dbRef, orderByKey(), limitToLast(pageSize + 1))
                : query(dbRef, orderByKey(), endBefore(cursorKeyRef.current), limitToLast(pageSize + 1));

            const snapshot = await get(pageQuery);
            if (!snapshot.exists()) {
                if (reset) setStudents([]);
                setHasMore(false);
                return;
            }

            const entries: [string, any][] = [];
            snapshot.forEach(childSnap => {
                if (childSnap.key) {
                    entries.push([childSnap.key, childSnap.val()]);
                }
            });

            const moreAvailable = entries.length > pageSize;
            const pageEntries = moreAvailable ? entries.slice(entries.length - pageSize) : entries;

            // Oldest key in this batch becomes the cursor for the next page
            cursorKeyRef.current = pageEntries[0]?.[0] ?? null;
            setHasMore(moreAvailable);

            // Reverse so newest push-key appears first
            const list: Student[] = pageEntries
                .reverse()
                .map(([key, val]) => ({ ...val, id: key }));

            setStudents(prev => (reset ? list : [...prev, ...list]));
        } catch (error) {
            console.error('Firebase student cursor pagination error:', error);
        } finally {
            setIsLoading(false);
            setIsLoadingMore(false);
        }
    }, [pageSize]);

    useEffect(() => {
        if (!autoListen) return;
        fetchPage(true);
        fetchTotalCount();
    }, [autoListen, fetchPage, fetchTotalCount]);

    const searchAllStudents = useCallback(async (searchText: string, level?: string): Promise<Student[]> => {
        const qText = searchText.trim();
        let all = allStudentsCacheRef.current;

        if (!all) {
            const snap = await get(ref(db, DB_PATH));
            if (snap.exists()) {
                const data = snap.val();
                all = Object.keys(data)
                    .map(key => ({ ...data[key], id: key }))
                    .sort((a, b) => new Date(b.loginDate).getTime() - new Date(a.loginDate).getTime());
            } else {
                all = [];
            }
            allStudentsCacheRef.current = all;
            setTotalCount(all.length);
        }

        return all.filter(s => {
            const matchesLevel = !level || level === 'all' || s.level === level;
            const matchesQuery = !qText || s.name.includes(qText) || s.phone.includes(qText);
            return matchesLevel && matchesQuery;
        });
    }, []);

    const fetchByLevel = useCallback(async (level: string): Promise<Student[]> => {
        const dbRef = ref(db, DB_PATH);
        try {
            const levelQuery = query(dbRef, orderByChild('level'), equalTo(level));
            const snap = await get(levelQuery);
            if (!snap.exists()) return [];
            const data = snap.val();
            return Object.keys(data)
                .map(key => ({ ...data[key], id: key }))
                .sort((a, b) => new Date(b.loginDate).getTime() - new Date(a.loginDate).getTime());
        } catch {
            return searchAllStudents('', level);
        }
    }, [searchAllStudents]);

    const loadMoreStudents = useCallback(() => fetchPage(false), [fetchPage]);
    const refreshStudents = useCallback(() => {
        allStudentsCacheRef.current = null;
        fetchTotalCount();
        return fetchPage(true);
    }, [fetchPage, fetchTotalCount]);

    const loginByPhone = useCallback(async (phone: string): Promise<Student | null> => {
        console.log('useStudentStore: loginByPhone called for:', phone);
        const dbRef = ref(db, DB_PATH);
        const phoneQuery = query(dbRef, orderByChild('phone'), equalTo(phone));

        try {
            // Add a 5s timeout for the fetch
            const fetchPromise = get(phoneQuery);
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Firebase connection timeout')), 5000)
            );

            const snapshot = await Promise.race([fetchPromise, timeoutPromise]) as any;
            console.log('useStudentStore: Received snapshot, exists:', snapshot.exists());

            if (snapshot.exists()) {
                const data = snapshot.val();
                // Even with equalTo, it returns an object { key: value }
                const entry = Object.entries(data)[0];
                if (entry) {
                    const [key, student] = entry;
                    console.log('useStudentStore: Student found, updating lastSeen');
                    await set(ref(db, `${DB_PATH}/${key}/lastSeen`), new Date().toISOString());
                    return { ...(student as any), id: key };
                }
            }
            console.log('useStudentStore: Student not found in database');
        } catch (err) {
            console.error('useStudentStore: Login error:', err);
            throw err;
        }
        return null;
    }, []);

    const registerStudent = useCallback(async (name: string, phone: string, level: string): Promise<string> => {
        // Check if student already exists with this phone
        const existing = await loginByPhone(phone);
        if (existing) {
            throw new Error('رقم الهاتف مسجل بالفعل');
        }

        // Create new student
        const newStudentRef = push(ref(db, DB_PATH));
        const now = new Date().toISOString();
        await set(newStudentRef, {
            name: name.trim(),
            phone: phone.trim(),
            level: level,
            loginDate: now,
            lastSeen: now,
        });
        return newStudentRef.key || '';
    }, [loginByPhone]);

    const removeStudent = useCallback(async (studentId: string) => {
        await remove(ref(db, `${DB_PATH}/${studentId}`));
        setStudents(prev => prev.filter(s => s.id !== studentId));
        if (allStudentsCacheRef.current) {
            allStudentsCacheRef.current = allStudentsCacheRef.current.filter(s => s.id !== studentId);
        }
        setTotalCount(prev => (prev !== null ? Math.max(0, prev - 1) : null));
    }, []);

    const updateStudent = useCallback(async (studentId: string, data: Partial<Student>) => {
        if (!studentId) throw new Error('studentId required');
        await update(ref(db, `${DB_PATH}/${studentId}`), data as any);
    }, []);

    return {
        students,
        totalCount,
        isLoading,
        isLoadingMore,
        hasMore,
        loadMoreStudents,
        refreshStudents,
        searchAllStudents,
        fetchByLevel,
        registerStudent,
        removeStudent,
        loginByPhone,
        updateStudent
    };
}
