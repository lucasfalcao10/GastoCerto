/**
 * Public web config of the Firebase project (Project settings > Your apps).
 * These values are not secrets: they ship inside the site. Access to the data
 * is guarded by the rules in firebase/firestore.rules.
 * Project meus-gastos-2a04e is shared with the old GastoCerto app, so this
 * app only uses collections that start with "roles_".
 * Set it to null to run with each device keeping its own list.
 */
export const firebaseConfig: {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
} | null = {
  apiKey: "AIzaSyCsKTKa15jSfDic1SlehpXNpIrBrpryauQ",
  authDomain: "meus-gastos-2a04e.firebaseapp.com",
  projectId: "meus-gastos-2a04e",
  storageBucket: "meus-gastos-2a04e.firebasestorage.app",
  messagingSenderId: "76744848170",
  appId: "1:76744848170:web:285429da75470f024ae453",
};
