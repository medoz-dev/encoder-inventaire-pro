/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Key,
  Unlock,
  Lock,
  Copy,
  Check,
  RotateCcw,
  Trash2,
  HelpCircle,
  ArrowRight,
  Clipboard,
  FileText,
  CheckCircle,
  AlertTriangle,
  Layers,
  BookOpen,
  Eye,
  EyeOff,
  Sparkles,
  RefreshCw,
  Plus,
  Info,
  X,
  Download
} from "lucide-react";
import { decodeVaultV2, encodeVaultV2, decodeBase64Utf8, encodeBase64Utf8, reverseUnicode, shiftUnicode } from "./utils/coder";
import { verifyIntegrityToken } from "./utils/integrity";

interface HistoryItem {
  id: string;
  timestamp: number;
  type: "decode" | "encode";
  input: string;
  output: string;
  isBatch: boolean;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<"decode" | "encode">("decode");
  const [inputText, setInputText] = useState("");
  const [outputText, setOutputText] = useState("");
  const [batchMode, setBatchMode] = useState(false);
  const [livePreview, setLivePreview] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showDocs, setShowDocs] = useState(false);
  const [showStepDetail, setShowStepDetail] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [tracePassword, setTracePassword] = useState("");
  const [isTraceUnlocked, setIsTraceUnlocked] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  // Platform protection gate state
  const [isPlatformUnlocked, setIsPlatformUnlocked] = useState(() => {
    return sessionStorage.getItem("inventaire_pro_unlocked") === "true";
  });
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");
  const [showPass, setShowPass] = useState(false);


  // References
  const textInputRef = useRef<HTMLTextAreaElement>(null);

  // Load history from localStorage
  useEffect(() => {
    try {
      const storedHistory = localStorage.getItem("mcoder_vault_history_v2");
      if (storedHistory) {
        setHistory(JSON.parse(storedHistory));
      }
    } catch (e) {
      console.error("Impossible de lire l'historique", e);
    }
  }, []);

  // Save history to localStorage
  const saveHistory = (newHistory: HistoryItem[]) => {
    setHistory(newHistory);
    try {
      localStorage.setItem("mcoder_vault_history_v2", JSON.stringify(newHistory));
    } catch (e) {
      console.error("Impossible de sauvegarder l'historique", e);
    }
  };

  // Run conversion
  const handleConvert = (textToConvert = inputText, force = false) => {
    if (!textToConvert.trim()) {
      setOutputText("");
      setErrorMessage(null);
      return;
    }

    if (batchMode) {
      // Batch mode: Process line by line
      const lines = textToConvert.split("\n");
      const results: string[] = [];
      let successCount = 0;
      let failCount = 0;

      lines.forEach((line) => {
        const trimmedLine = line.trim();
        if (!trimmedLine) {
          results.push("");
          return;
        }

        if (activeTab === "decode") {
          const res = decodeVaultV2(trimmedLine);
          if (res.success) {
            results.push(res.result);
            successCount++;
          } else {
            results.push(`[❌ Erreur: ${res.error || "Format invalide"}]`);
            failCount++;
          }
        } else {
          const res = encodeVaultV2(line); // Preserve spaces for passwords in encode
          if (res.success) {
            results.push(res.result);
            successCount++;
          } else {
            results.push(`[❌ Erreur: Encodage échoué]`);
            failCount++;
          }
        }
      });

      const finalOutput = results.join("\n");
      setOutputText(finalOutput);

      if (successCount === 0 && failCount > 0) {
        setErrorMessage("Tous les éléments de la liste ont échoué au traitement.");
      } else if (failCount > 0) {
        setErrorMessage(`Traitement partiel : ${successCount} réussi(s), ${failCount} échoué(s).`);
      } else {
        setErrorMessage(null);
      }

      // Add to history if forced or not empty
      if (force && finalOutput.trim()) {
        addToHistory(textToConvert, finalOutput, true);
      }
    } else {
      // Single mode
      if (activeTab === "decode") {
        const res = decodeVaultV2(textToConvert);
        if (res.success) {
          setOutputText(res.result);
          setErrorMessage(null);
          if (force) {
            addToHistory(textToConvert, res.result, false);
          }
        } else {
          setOutputText("");
          setErrorMessage(res.error || "Échec du décodage");
        }
      } else {
        const res = encodeVaultV2(textToConvert);
        if (res.success) {
          setOutputText(res.result);
          setErrorMessage(null);
          if (force) {
            addToHistory(textToConvert, res.result, false);
          }
        } else {
          setOutputText("");
          setErrorMessage(res.error || "Échec de l'encodage");
        }
      }
    }
  };

  // Run live conversion when input or tab changes
  useEffect(() => {
    if (livePreview) {
      handleConvert(inputText, false);
    }
  }, [inputText, activeTab, batchMode, livePreview]);

  // Add transaction to history
  const addToHistory = (input: string, output: string, isBatchMode: boolean) => {
    // Avoid duplicates for identical top element
    if (history.length > 0 && history[0].input === input && history[0].type === activeTab) {
      return;
    }

    const newItem: HistoryItem = {
      id: Math.random().toString(36).substring(2, 11),
      timestamp: Date.now(),
      type: activeTab,
      input,
      output,
      isBatch: isBatchMode,
    };

    const updated = [newItem, ...history.slice(0, 49)]; // Limit to 50 items
    saveHistory(updated);
    showToast("Ajouté à l'historique");
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2000);
  };

  const handleCopy = (text: string, id: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast("Copié dans le presse-papiers !");
    setTimeout(() => {
      setCopiedId(null);
    }, 1500);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setInputText(text);
        showToast("Collé avec succès !");
      }
    } catch (err) {
      showToast("Autorisation de lecture refusée.");
    }
  };

  const handleClear = () => {
    setInputText("");
    setOutputText("");
    setErrorMessage(null);
    if (textInputRef.current) {
      textInputRef.current.focus();
    }
    showToast("Champs réinitialisés");
  };

  const deleteHistoryItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = history.filter((item) => item.id !== id);
    saveHistory(updated);
    showToast("Élément supprimé");
  };

  const clearAllHistory = () => {
    if (window.confirm("Voulez-vous vraiment effacer tout l'historique ?")) {
      saveHistory([]);
      showToast("Historique réinitialisé");
    }
  };

  const exportHistory = () => {
    if (history.length === 0) {
      showToast("L'historique est vide.");
      return;
    }
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(history, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `historique_inventaire_pro_${Date.now()}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      showToast("Historique exporté !");
    } catch (err) {
      showToast("Erreur lors de l'exportation.");
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyIntegrityToken(loginUser, loginPass)) {
      setIsPlatformUnlocked(true);
      sessionStorage.setItem("inventaire_pro_unlocked", "true");
      setLoginError("");
      showToast("Accès autorisé. Bienvenue.");
    } else {
      setLoginError("Identifiant ou mot de passe incorrect.");
    }
  };

  const handleLogout = () => {
    setIsPlatformUnlocked(false);
    sessionStorage.removeItem("inventaire_pro_unlocked");
    setLoginUser("");
    setLoginPass("");
    showToast("Session fermée.");
  };

  const loadHistoryItem = (item: HistoryItem) => {
    setActiveTab(item.type);
    setBatchMode(item.isBatch);
    setInputText(item.input);
    setOutputText(item.output);
    showToast("Élément restauré");
  };

  // Trace steps generator for first line
  const firstLineInput = inputText.split("\n")[0] || "";

  // Helper step builder for decode
  const getDecodeSteps = () => {
    if (!firstLineInput) return [];
    const steps = [];
    
    // Original Code
    steps.push({
      title: "1. Code brut",
      val: firstLineInput,
      desc: "Source cryptée.",
    });

    // Clean space & padding
    let cleanCode = firstLineInput.replace(/\s+/g, "");
    const missingPadding = cleanCode.length % 4;
    let paddingAdded = 0;
    if (missingPadding) {
      paddingAdded = 4 - missingPadding;
      cleanCode += "=".repeat(paddingAdded);
    }

    if (paddingAdded > 0) {
      steps.push({
        title: "2. Alignement Padding",
        val: cleanCode,
        desc: `Ajustement de ${paddingAdded} '='.`,
      });
    }

    // Base64 decode
    let decoded = "";
    try {
      try {
        decoded = decodeBase64Utf8(cleanCode);
      } catch {
        decoded = window.atob(cleanCode);
      }
      steps.push({
        title: "3. Décodage Base64",
        val: decoded,
        desc: "Base64 standard décodé.",
      });

      // Check V2 prefix
      if (decoded.startsWith("V2-")) {
        const content = decoded.slice(3);
        steps.push({
          title: "4. Préfixe V2-",
          val: content,
          desc: "Extraction de la charge utile.",
        });

        // Shift -2
        const shifted = shiftUnicode(content, -2);
        steps.push({
          title: "5. Unicode Shift -2",
          val: shifted,
          desc: "Décalage inverse appliqué.",
        });

        // Reverse
        const original = reverseUnicode(shifted);
        steps.push({
          title: "6. Chaîne finale",
          val: original,
          desc: "Inversion de chaîne effectuée.",
          highlight: true,
        });
      } else {
        steps.push({
          title: "4. Vérification",
          val: "ÉCHEC",
          desc: "Préfixe 'V2-' manquant.",
          error: true,
        });
      }
    } catch {
      steps.push({
        title: "3. Décodage Base64",
        val: "ÉCHEC",
        desc: "Structure Base64 invalide.",
        error: true,
      });
    }

    return steps;
  };

  // Helper step builder for encode
  const getEncodeSteps = () => {
    if (!firstLineInput) return [];
    const steps = [];

    // Original text
    steps.push({
      title: "1. Source brut",
      val: firstLineInput,
      desc: "Texte à sécuriser.",
    });

    // Reverse
    const reversed = reverseUnicode(firstLineInput);
    steps.push({
      title: "2. Inversion",
      val: reversed,
      desc: "Lecture inversée.",
    });

    // Shift +2
    const shifted = shiftUnicode(reversed, 2);
    steps.push({
      title: "3. Unicode Shift +2",
      val: shifted,
      desc: "Décalage appliqué.",
    });

    // Prepend V2-
    const prefixed = "V2-" + shifted;
    steps.push({
      title: "4. Préfixe V2-",
      val: prefixed,
      desc: "Ajout de l'entête.",
    });

    // Base64 encode
    try {
      const result = encodeBase64Utf8(prefixed);
      steps.push({
        title: "5. Encodage Base64",
        val: result,
        desc: "Chaîne finale générée.",
        highlight: true,
      });
    } catch {
      steps.push({
        title: "5. Encodage Base64",
        val: "ÉCHEC",
        desc: "Erreur de conversion.",
        error: true,
      });
    }

    return steps;
  };

  const stepsData = activeTab === "decode" ? getDecodeSteps() : getEncodeSteps();

  // Presets/Samples for quickly testing the app
  const insertSample = () => {
    if (activeTab === "decode") {
      // "V2-qnngJ" base64 is "VjItcW5uZ0o=" which decodes to "Hello"
      setInputText("VjItcW5uZ0o=");
      showToast("Exemple inséré : Hello");
    } else {
      setInputText("Admin@Pass2026");
      showToast("Exemple inséré : Admin@Pass2026");
    }
  };

  return (
    <div className="min-h-screen bg-[#fdfdfd] text-[#1a1a1a] font-sans flex flex-col selection:bg-black/10 selection:text-black">
      
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-black text-white font-medium px-5 py-2.5 rounded-full shadow-lg flex items-center gap-2 text-sm border border-gray-800"
          >
            <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Bar */}
      <header className="border-b border-gray-200 bg-white/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="h-10 w-10 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-950 shrink-0">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-semibold text-lg tracking-tight text-gray-900">
                  M-Coder <span className="font-light italic text-gray-500">v2</span>
                </span>
                <span className="text-[9px] uppercase tracking-wider bg-gray-100 text-gray-800 px-1.5 py-0.5 rounded font-mono border border-gray-200 font-bold">
                  SECURE
                </span>
              </div>
              <p className="text-[11px] text-gray-500">Console de décryptage Inventaire Pro</p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            <button
              onClick={() => setShowDocs(!showDocs)}
              className={`text-[11px] px-2.5 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5 font-semibold cursor-pointer ${
                showDocs
                  ? "bg-gray-900 text-white border-transparent"
                  : "bg-white text-gray-600 border-gray-200 hover:text-black hover:border-gray-300"
              }`}
              style={{ minHeight: "32px" }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{showDocs ? "Masquer Specs" : "Specs"}</span>
            </button>

            <button
              onClick={() => setShowHistoryDrawer(true)}
              className="text-[11px] px-2.5 py-1.5 rounded-lg border bg-white text-gray-600 border-gray-200 hover:text-black hover:border-gray-300 transition-colors flex items-center gap-1.5 font-semibold cursor-pointer relative"
              style={{ minHeight: "32px" }}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Historique</span>
              {history.length > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-black text-[9px] font-bold text-white px-1 font-mono">
                  {history.length}
                </span>
              )}
            </button>

            {isPlatformUnlocked && (
              <button
                onClick={handleLogout}
                className="text-[11px] px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors flex items-center gap-1.5 font-semibold cursor-pointer"
                style={{ minHeight: "32px" }}
              >
                <X className="w-3.5 h-3.5" />
                <span>Quitter</span>
              </button>
            )}

            <span className="text-[10px] font-mono text-gray-500 bg-gray-50 px-2 py-1.5 rounded-md border border-gray-200 hidden xs:inline-block">
              v2.4.1-REL
            </span>
          </div>
        </div>
      </header>

      {/* Security Gate Guard */}
      {!isPlatformUnlocked ? (
        <div className="flex-1 flex items-center justify-center p-4 bg-gray-50/50">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6"
          >
            <div className="text-center space-y-2">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-black flex items-center justify-center text-white shadow-md">
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="font-display font-semibold text-lg text-gray-950 uppercase tracking-wider">
                Accès Sécurisé
              </h2>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-gray-500 tracking-wider">
                  Identifiant
                </label>
                <input
                  type="text"
                  required
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="Nom d'utilisateur..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50/50 text-sm focus:bg-white focus:outline-none focus:ring-1 focus:ring-black focus:border-black transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-gray-500 tracking-wider">
                  Mot de passe
                </label>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    required
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Saisir le mot de passe..."
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-gray-200 bg-gray-50/50 text-sm focus:bg-white focus:outline-none focus:ring-1 focus:ring-black focus:border-black transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black transition-colors"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="text-xs font-semibold text-red-600 bg-red-50 border border-red-100 p-3 rounded-xl flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </motion.div>
              )}

              <button
                type="submit"
                className="w-full bg-black hover:bg-gray-900 text-white font-semibold py-3 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
              >
                <Unlock className="w-4 h-4" />
                <span>Se connecter</span>
              </button>
            </form>
          </motion.div>
        </div>
      ) : (
        <>
          {/* Main Grid Content */}
          <main className="flex-1 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 w-full">
        
        {/* Quick Intro Banner if Docs are Open */}
        <AnimatePresence>
          {showDocs && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden mb-4"
            >
              <div className="bg-[#f8f8f8] border border-gray-200 p-4 rounded-xl relative">
                <h3 className="font-display font-bold text-gray-950 mb-1 flex items-center gap-2 text-xs uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Algorithme M-Coder V2
                </h3>
                <p className="text-[11px] text-gray-500 leading-normal max-w-3xl">
                  Traitement réversible : Inversion de chaîne ➔ Décalage Unicode +2 ➔ Préfixe "V2-" ➔ Encodage Base64 (UTF-8).
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Master Workspace Centered Layout */}
        <div className="max-w-3xl mx-auto space-y-6">
          
          {/* Work Bench Panel */}
          <div className="space-y-6">
            
            {/* Workbench Box */}
            <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
              
              {/* Tab Selector bar */}
              <div className="flex border-b border-gray-200 bg-[#f8f8f8] p-1">
                <button
                  onClick={() => {
                    setActiveTab("decode");
                    setInputText("");
                    setOutputText("");
                    setErrorMessage(null);
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg font-bold text-xs transition-all relative cursor-pointer uppercase tracking-wider ${
                    activeTab === "decode"
                      ? "text-black bg-white shadow-sm font-extrabold"
                      : "text-gray-500 hover:text-gray-800 hover:bg-gray-100/50"
                  }`}
                  style={{ minHeight: "38px" }}
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>DÉCODER</span>
                  {activeTab === "decode" && (
                    <motion.div
                      layoutId="activeTabGlow"
                      className="absolute bottom-0 left-3 right-3 h-0.5 bg-black rounded-full"
                    />
                  )}
                </button>
                <button
                  onClick={() => {
                    setActiveTab("encode");
                    setInputText("");
                    setOutputText("");
                    setErrorMessage(null);
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg font-bold text-xs transition-all relative cursor-pointer uppercase tracking-wider ${
                    activeTab === "encode"
                      ? "text-black bg-white shadow-sm font-extrabold"
                      : "text-gray-500 hover:text-gray-800 hover:bg-gray-100/50"
                  }`}
                  style={{ minHeight: "38px" }}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>ENCODER</span>
                  {activeTab === "encode" && (
                    <motion.div
                      layoutId="activeTabGlow"
                      className="absolute bottom-0 left-3 right-3 h-0.5 bg-black rounded-full"
                    />
                  )}
                </button>
              </div>

              {/* Workspace Box Body */}
              <div className="p-4 sm:p-6 space-y-4">
                
                {/* Control Toggles */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f8f8f8]/80 px-3 py-2 rounded-xl border border-gray-200/60">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={batchMode}
                        onChange={(e) => {
                          setBatchMode(e.target.checked);
                          setInputText("");
                          setOutputText("");
                          setErrorMessage(null);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-gray-400 after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-black peer-checked:after:bg-white peer-checked:after:border-black relative"></div>
                      <span className="text-[11px] font-bold text-gray-700 flex items-center gap-1">
                        Mode Liste
                      </span>
                    </label>


                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={insertSample}
                      className="text-[10px] text-gray-700 bg-white hover:bg-gray-50 transition-all font-bold py-1 px-2 rounded border border-gray-200 shadow-sm cursor-pointer"
                    >
                      Exemple
                    </button>
                    <button
                      onClick={handleClear}
                      className="text-[10px] text-gray-500 bg-white hover:bg-gray-50 transition-all font-bold py-1 px-2 rounded border border-gray-200 shadow-sm cursor-pointer"
                    >
                      Effacer
                    </button>
                  </div>
                </div>

                {/* Input block */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center px-0.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                      {activeTab === "decode" 
                        ? (batchMode ? "Codes à décoder (un par ligne)" : "Code Vault")
                        : (batchMode ? "Textes à encoder (un par ligne)" : "Texte source")
                      }
                    </label>
                    <div className="flex items-center">
                      <button
                        onClick={handlePaste}
                        className="text-[11px] text-gray-500 hover:text-black flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-gray-100 transition-colors cursor-pointer font-semibold"
                        title="Coller depuis le presse-papiers"
                        style={{ minHeight: "24px" }}
                      >
                        <Clipboard className="w-3 h-3" />
                        <span>Coller</span>
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <textarea
                      ref={textInputRef}
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder={
                        activeTab === "decode"
                          ? (batchMode 
                              ? "Collez vos codes (un par ligne)..." 
                              : "Code V2- (Ex: VjIt...)")
                          : (batchMode 
                              ? "Mots de passe à encoder (un par ligne)..." 
                              : "Saisir le texte à encoder")
                      }
                      className="w-full h-36 bg-white border border-gray-300 rounded-2xl p-4 font-mono text-sm text-[#1a1a1a] focus:outline-none focus:ring-1 focus:ring-black focus:border-black transition-all resize-none shadow-inner placeholder:text-gray-400 leading-relaxed"
                    />
                    {inputText && (
                      <div className="absolute bottom-3 right-3 text-[10px] font-mono text-gray-500 bg-gray-50 px-2 py-1 rounded border border-gray-200">
                        {batchMode 
                          ? `${inputText.split("\n").filter(Boolean).length} élément(s)` 
                          : `${inputText.length} caractères`
                        }
                      </div>
                    )}
                  </div>
                </div>

                {/* Error Banner */}
                <AnimatePresence>
                  {errorMessage && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="bg-red-500/5 border border-red-200 text-red-800 p-3 rounded-xl flex items-start gap-2.5"
                    >
                      <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-bold text-[10px] uppercase tracking-wider text-red-900 mb-0.5">Erreur</h4>
                        <p className="text-[11px] text-red-700 leading-relaxed">{errorMessage}</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Output block */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between items-center px-0.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                      {activeTab === "decode" ? "Résultat décodé" : "Résultat encodé"}
                    </label>
                    {outputText && (
                      <button
                        onClick={() => handleCopy(outputText, "output_main")}
                        className="text-[11px] text-gray-500 hover:text-black flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-gray-100 transition-colors cursor-pointer font-semibold"
                        style={{ minHeight: "24px" }}
                      >
                        {copiedId === "output_main" ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-700">Copié</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copier</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className={`w-full h-32 bg-gray-900 text-white rounded-xl p-4 font-mono text-sm leading-relaxed overflow-y-auto shadow-inner relative group border ${
                    errorMessage ? "border-red-950" : "border-gray-800"
                  }`}>
                    {outputText ? (
                      <div className="flex flex-col h-full justify-between">
                        <pre className="text-white whitespace-pre-wrap text-lg tracking-tight font-light">{outputText}</pre>
                      </div>
                    ) : (
                      <div className="text-gray-500 flex flex-col items-center justify-center h-full gap-1 italic text-xs">
                        <span>Le résultat s'affiche ici.</span>
                      </div>
                    )}

                    {outputText && (
                      <div className="absolute right-3 bottom-3 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleCopy(outputText, "output_main_hover")}
                          className="px-2 py-1 bg-gray-800 text-[9px] uppercase tracking-wider border border-gray-700 hover:bg-gray-700 cursor-pointer font-sans rounded text-gray-300 font-bold"
                        >
                          Copy
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Enregistrer button to trigger saving output to history */}
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => handleConvert(inputText, true)}
                    className="flex-1 bg-black hover:bg-gray-800 text-white font-bold py-3 px-5 rounded-xl transition-all shadow active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer font-display text-xs uppercase tracking-widest"
                    style={{ minHeight: "44px" }}
                  >
                    <Plus className="w-4 h-4" />
                    <span>ENREGISTRER</span>
                  </button>
                </div>

              </div>
            </div>

            {/* Interactive Step Detail Section */}
            {firstLineInput && !batchMode && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-3xl border border-gray-200 p-6 space-y-4 shadow-sm"
              >
                {!isTraceUnlocked ? (
                  <div className="space-y-3 py-1">
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-gray-400" />
                        <span className="text-xs font-bold uppercase text-gray-600 tracking-wider">Détail</span>
                      </div>
                      <div className="w-full sm:w-auto max-w-[180px]">
                        <input
                          type="password"
                          placeholder="Code d'accès..."
                          value={tracePassword}
                          onChange={(e) => {
                            setTracePassword(e.target.value);
                            if (e.target.value === "Inventairepro2026") {
                              setIsTraceUnlocked(true);
                              showToast("Détails déverrouillés !");
                            }
                          }}
                          className="w-full text-xs font-mono px-2.5 py-1.5 bg-[#f9f9f9] border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-black focus:border-black text-center text-black font-semibold"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                      <h3 className="font-display font-semibold text-gray-950 text-xs uppercase tracking-wider">
                        Détail
                      </h3>
                      <button
                        onClick={() => {
                          setIsTraceUnlocked(false);
                          setTracePassword("");
                          showToast("Détails verrouillés");
                        }}
                        className="text-[10px] text-gray-400 hover:text-black cursor-pointer font-bold uppercase tracking-wider"
                      >
                        Masquer
                      </button>
                    </div>

                    {/* Pipeline visual steps */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {stepsData.map((step, index) => {
                        return (
                          <div
                            key={index}
                            className={`p-3 rounded-xl border transition-all relative overflow-hidden ${
                              step.error
                                ? "bg-red-500/5 border-red-200"
                                : step.highlight
                                ? "bg-gray-50 border-gray-300 md:col-span-2"
                                : "bg-[#f8f8f8]/60 border-gray-200"
                            }`}
                          >
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-[9px] font-mono tracking-widest uppercase text-gray-400 font-bold">
                                {step.title}
                              </span>
                            </div>
                            <div className="font-mono text-xs text-gray-900 mb-0.5 truncate bg-white px-2.5 py-1.5 rounded-lg border border-gray-100 max-w-full font-semibold">
                              {step.val}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </motion.div>
            )}

          </div>

        </div>

      </main>
    </>
  )}

      {/* Slide-over History Drawer */}
      <AnimatePresence>
        {showHistoryDrawer && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHistoryDrawer(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 cursor-pointer"
            />

            {/* Panel */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 250 }}
              className="fixed right-0 top-0 bottom-0 w-full sm:max-w-md bg-white border-l border-gray-200 z-50 flex flex-col shadow-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-5 border-b border-gray-100 bg-[#fbfbfb]">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-white border border-gray-200 flex items-center justify-center text-gray-950 shadow-sm shrink-0">
                    <FileText className="w-4 h-4 text-gray-700" />
                  </div>
                  <h3 className="font-display font-semibold text-gray-950 text-xs uppercase tracking-wider">Historique des clés</h3>
                </div>
                
                <div className="flex items-center gap-2">
                  {history.length > 0 && (
                    <>
                      <button
                        onClick={exportHistory}
                        className="text-[10px] uppercase font-bold text-gray-700 hover:text-black transition-colors flex items-center gap-1 px-2 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 shadow-sm cursor-pointer"
                        title="Exporter l'historique en JSON"
                      >
                        <Download className="w-3 h-3" />
                        <span>Exporter</span>
                      </button>
                      <button
                        onClick={clearAllHistory}
                        className="text-[10px] uppercase font-bold text-red-600 hover:text-red-800 transition-colors flex items-center gap-1 px-2 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 shadow-sm cursor-pointer"
                        title="Vider l'historique"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Vider</span>
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setShowHistoryDrawer(false)}
                    className="h-8 w-8 rounded-lg border border-gray-200 hover:bg-gray-50 flex items-center justify-center text-gray-400 hover:text-black transition-colors cursor-pointer"
                    title="Fermer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* History list container */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gray-50/20">
                {history.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-400 italic space-y-2">
                    <HelpCircle className="w-8 h-8 opacity-25 text-gray-400" />
                    <p className="text-xs font-semibold text-gray-600">Aucun historique enregistré.</p>
                    <p className="text-[11px] text-gray-400 max-w-[240px] leading-normal">
                      Veuillez saisir des clés et cliquer sur "Enregistrer" pour peupler cette liste.
                    </p>
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                    {history.map((item) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        onClick={() => {
                          loadHistoryItem(item);
                          setShowHistoryDrawer(false);
                          showToast("Clé chargée");
                        }}
                        className="group bg-white hover:bg-gray-50 border border-gray-200 p-4 rounded-xl transition-all duration-200 cursor-pointer relative flex flex-col gap-3 shadow-sm"
                      >
                        {/* Title Row */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            {item.type === "decode" ? (
                              <span className="text-[9px] font-mono font-bold uppercase bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded">
                                DECRYPT
                              </span>
                            ) : (
                              <span className="text-[9px] font-mono font-bold uppercase bg-blue-100 text-blue-800 border border-blue-200 px-2 py-0.5 rounded">
                                ENCRYPT
                              </span>
                            )}
                            {item.isBatch && (
                              <span className="text-[9px] font-mono font-semibold bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded border border-gray-200">
                                BATCH
                              </span>
                            )}
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <span className="text-[9px] font-mono text-gray-400">
                              {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                            <button
                              onClick={(e) => deleteHistoryItem(item.id, e)}
                              className="text-gray-400 hover:text-red-600 p-1 rounded-md transition-colors cursor-pointer"
                              title="Retirer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Values preview */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center text-[11px]">
                            <span className="text-gray-400 uppercase tracking-wider text-[9px] font-bold">Input:</span>
                            <span className="font-mono text-gray-600 truncate max-w-[200px] text-right">{item.input}</span>
                          </div>
                          <div className="flex justify-between items-center text-[11px] bg-gray-50 p-2 rounded-lg border border-gray-200">
                            <span className="text-gray-900 uppercase tracking-wider text-[9px] font-bold">Output:</span>
                            <span className="font-mono text-gray-900 font-medium truncate max-w-[200px] text-right">{item.output}</span>
                          </div>
                        </div>

                        {/* Hover Overlay Button */}
                        <div className="text-[10px] text-gray-400 font-mono text-right pt-2 border-t border-gray-100 flex items-center justify-between">
                          <span className="text-gray-400 group-hover:text-black transition-colors font-semibold">Cliquer pour charger</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(item.output, item.id);
                            }}
                            className="text-gray-700 hover:text-black flex items-center gap-1 font-semibold bg-gray-100 px-2 py-1 rounded hover:bg-gray-200 border border-gray-200 shadow-sm cursor-pointer text-[10px]"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>Copié</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copier</span>
                              </>
                            )}
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Footer copyright */}
      <footer className="border-t border-gray-100 bg-[#fbfbfb] text-gray-400 text-[10px] py-6 mt-8">
        <div className="max-w-7xl mx-auto px-4 text-center font-mono space-y-1">
          <p>© 2026 M-CODER V2 • Melchior Ganglo</p>
        </div>
      </footer>
    </div>
  );
}
