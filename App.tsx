import React, { useState, useCallback, useRef } from 'react';
import { analyzeImageAndCreatePrompt, enhancePrompt, generateImage } from './services/geminiService';
import Spinner from './components/Spinner';
import RefreshIcon from './components/icons/RefreshIcon';
import DownloadIcon from './components/icons/DownloadIcon';

// Inline Icon Components
const TextIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
);

const ImageIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
);


type AppState = 'HOME' | 'INPUT' | 'REVIEW_PROMPT' | 'GENERATING' | 'RESULT';
type FlowType = 'text' | 'image' | null;

const App: React.FC = () => {
    const [appState, setAppState] = useState<AppState>('HOME');
    const [flowType, setFlowType] = useState<FlowType>(null);
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);
    const [finalPrompt, setFinalPrompt] = useState<string>('');
    const [error, setError] = useState<string | null>(null);
    const [loadingMessage, setLoadingMessage] = useState<string>('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const ideaInputRef = useRef<HTMLTextAreaElement>(null);
    const overlayTextInputRef = useRef<HTMLInputElement>(null);

    const handleReset = () => {
        setAppState('HOME');
        setFlowType(null);
        setGeneratedImage(null);
        setFinalPrompt('');
        setError(null);
        setLoadingMessage('');
    };
    
    const handleFlowSelect = (flow: FlowType) => {
        setFlowType(flow);
        setAppState('INPUT');
        setError(null);
    };

    const handleGenerate = async () => {
        setError(null);

        if (flowType === 'text') {
            const idea = ideaInputRef.current?.value;
            if (!idea) {
                setError('Please enter a thumbnail idea.');
                return;
            }
            const overlayText = overlayTextInputRef.current?.value || '';
            setAppState('GENERATING');
            setLoadingMessage('Enhancing your idea into a prompt...');
            try {
                const prompt = await enhancePrompt(idea, overlayText);
                setFinalPrompt(prompt);
                setAppState('REVIEW_PROMPT');
            } catch (err) {
                const message = err instanceof Error ? err.message : 'An unknown error occurred.';
                setError(`Enhancement failed: ${message}`);
                setAppState('INPUT');
            }
        } else if (flowType === 'image') {
            const file = fileInputRef.current?.files?.[0];
             if (!file) {
                setError('Please select an image to reimagine.');
                return;
            }
            if (!file.type.startsWith('image/')) {
                setError('Please upload a valid image file.');
                return;
            }

            const overlayText = overlayTextInputRef.current?.value || '';
            setAppState('GENERATING');
            setLoadingMessage('Analyzing your image...');
            
            const reader = new FileReader();
            reader.onloadend = async () => {
                 const base64String = (reader.result as string).split(',')[1];
                 if (!base64String) {
                     setError('Could not read the image file.');
                     setAppState('INPUT');
                     return;
                 }
                try {
                    const result = await analyzeImageAndCreatePrompt(base64String, file.type);
                    let prompt = result.finalPrompt;
                     if (overlayText) {
                        prompt = prompt.replace(/\.\s*$/, '') + ` featuring the text "${overlayText}" in a bold, eye-catching font.`;
                    }
                    setFinalPrompt(prompt);
                    setLoadingMessage('Generating new thumbnail...');
                    const imageB64 = await generateImage(prompt);
                    setGeneratedImage(`data:image/png;base64,${imageB64}`);
                    setAppState('RESULT');

                } catch (err) {
                    const message = err instanceof Error ? err.message : 'An unknown error occurred.';
                    setError(`Generation failed: ${message}`);
                    setAppState('INPUT');
                }
            };
             reader.onerror = () => {
                 setError('There was an error reading the file.');
                 setAppState('INPUT');
            }
            reader.readAsDataURL(file);
        }
    };
    
    const handleFinalGenerate = async () => {
        if (!finalPrompt) {
            setError('Prompt cannot be empty.');
            return;
        }
        setError(null);
        setAppState('GENERATING');
        setLoadingMessage('Generating your thumbnail...');
        try {
            const imageB64 = await generateImage(finalPrompt);
            setGeneratedImage(`data:image/png;base64,${imageB64}`);
            setAppState('RESULT');
        } catch (err) {
            const message = err instanceof Error ? err.message : 'An unknown error occurred.';
            setError(`Generation failed: ${message}`);
            setAppState('REVIEW_PROMPT');
        }
    };

    const renderHome = () => (
        <div className="w-full max-w-3xl text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500">
                AI Thumbnail Generator
            </h1>
            <p className="text-gray-400 mb-10 text-lg">
                Choose your creative path.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <button onClick={() => handleFlowSelect('text')} className="bg-gray-800 p-8 rounded-lg border border-gray-700 hover:border-purple-500 hover:bg-gray-800/80 transition-all duration-300 flex flex-col items-center transform hover:-translate-y-1">
                    <TextIcon />
                    <h2 className="text-2xl font-bold mb-2">Start with a Text Idea</h2>
                    <p className="text-gray-400">Turn your concept into a stunning thumbnail from scratch.</p>
                </button>
                <button onClick={() => handleFlowSelect('image')} className="bg-gray-800 p-8 rounded-lg border border-gray-700 hover:border-blue-500 hover:bg-gray-800/80 transition-all duration-300 flex flex-col items-center transform hover:-translate-y-1">
                    <ImageIcon />
                    <h2 className="text-2xl font-bold mb-2">Reimagine from an Image</h2>
                    <p className="text-gray-400">Upload a thumbnail to analyze and generate new versions.</p>
                </button>
            </div>
        </div>
    );

    const renderInput = () => (
         <div className="w-full max-w-2xl">
            <button onClick={() => setAppState('HOME')} className="text-gray-400 hover:text-white mb-6">&larr; Back to start</button>
            <div className="bg-gray-800 p-8 rounded-lg border border-gray-700">
                <h1 className="text-3xl font-bold mb-4 text-center text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">
                    {flowType === 'text' ? 'Describe Your Thumbnail' : 'Upload Your Thumbnail'}
                </h1>
                
                {flowType === 'text' && (
                    <div className="mb-6">
                        <label htmlFor="idea" className="block text-lg font-medium text-gray-300 mb-2">Your Idea</label>
                        <textarea ref={ideaInputRef} id="idea" rows={3} className="w-full bg-gray-900 border border-gray-600 rounded-md p-3 text-white focus:ring-2 focus:ring-purple-500 focus:outline-none" placeholder="e.g., A cat discovering a hidden treasure chest on a mysterious island"></textarea>
                    </div>
                )}

                {flowType === 'image' && (
                    <div className="mb-6">
                         <label htmlFor="image-upload" className="block text-lg font-medium text-gray-300 mb-2">Image File</label>
                         <input ref={fileInputRef} id="image-upload" type="file" accept="image/*" className="w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-purple-600/20 file:text-purple-300 hover:file:bg-purple-600/30"/>
                    </div>
                )}
                
                 <div className="mb-8">
                    <label htmlFor="overlay-text" className="block text-lg font-medium text-gray-300 mb-2">Clickbait Text Overlay <span className="text-sm text-gray-500">(Optional)</span></label>
                    <input ref={overlayTextInputRef} type="text" id="overlay-text" className="w-full bg-gray-900 border border-gray-600 rounded-md p-3 text-white focus:ring-2 focus:ring-purple-500 focus:outline-none" placeholder="e.g., YOU WON'T BELIEVE THIS!"/>
                </div>

                {error && <p className="text-red-400 mb-4 bg-red-900/20 p-3 rounded-lg border border-red-400/30 text-center">{error}</p>}
                
                <button onClick={handleGenerate} className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-bold py-3 px-6 rounded-lg transition-all duration-300 transform hover:scale-105 text-xl">
                   {flowType === 'text' ? 'Enhance Prompt' : 'Generate Thumbnail'}
                </button>
            </div>
        </div>
    );
    
    const renderReviewPrompt = () => (
        <div className="w-full max-w-2xl">
            <button onClick={() => setAppState('INPUT')} className="text-gray-400 hover:text-white mb-6">&larr; Back to Idea</button>
            <div className="bg-gray-800 p-8 rounded-lg border border-gray-700">
                <h1 className="text-3xl font-bold mb-4 text-center text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">
                    Review & Refine Your Prompt
                </h1>
                <p className="text-gray-400 text-center mb-6">The AI has enhanced your idea. Feel free to edit the prompt below before generating the image.</p>
                
                <div className="mb-6">
                    <label htmlFor="review-prompt" className="block text-lg font-medium text-gray-300 mb-2">Enhanced Prompt</label>
                    <textarea 
                        id="review-prompt" 
                        rows={6} 
                        className="w-full bg-gray-900 border border-gray-600 rounded-md p-3 text-white focus:ring-2 focus:ring-purple-500 focus:outline-none" 
                        value={finalPrompt}
                        onChange={(e) => setFinalPrompt(e.target.value)}
                        aria-label="Enhanced prompt text area"
                    />
                </div>
    
                {error && <p className="text-red-400 mb-4 bg-red-900/20 p-3 rounded-lg border border-red-400/30 text-center">{error}</p>}
                
                <button onClick={handleFinalGenerate} className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-bold py-3 px-6 rounded-lg transition-all duration-300 transform hover:scale-105 text-xl">
                    Generate Image
                </button>
            </div>
        </div>
    );
    
    const renderLoading = () => (
        <div className="flex flex-col items-center justify-center text-center" role="status" aria-live="polite">
          <Spinner />
          <p className="mt-4 text-xl text-gray-300">{loadingMessage}</p>
        </div>
    );
    
    const renderResult = () => (
         <div className="w-full max-w-4xl text-center">
            <h1 className="text-4xl font-bold mb-6 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">Generation Complete!</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                <div className="bg-gray-800 p-6 rounded-lg">
                     <h2 className="text-2xl font-bold mb-4 text-purple-400">Final Prompt Used</h2>
                     <p className="text-gray-300 italic bg-gray-900 p-4 rounded-md">"{finalPrompt}"</p>
                </div>
                 <div>
                    <div className="rounded-lg overflow-hidden shadow-2xl shadow-purple-500/20 w-full relative group">
                        {generatedImage && <img src={generatedImage} alt="Generated thumbnail" className="w-full aspect-video object-cover" />}
                        <a href={generatedImage ?? '#'} download="generated-thumbnail.png" className="absolute bottom-4 right-4 bg-gray-900/50 p-3 rounded-full text-white backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300 hover:bg-gray-900/80" aria-label="Download image">
                            <DownloadIcon />
                        </a>
                    </div>
                </div>
            </div>
            <div className="mt-8 flex justify-center">
                <button onClick={handleReset} className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-6 rounded-lg transition-all duration-300 transform hover:scale-105 flex items-center justify-center gap-2">
                    <RefreshIcon />
                    Start Over
                </button>
            </div>
        </div>
    );
    
    const renderContent = () => {
        switch (appState) {
            case 'HOME': return renderHome();
            case 'INPUT': return renderInput();
            case 'REVIEW_PROMPT': return renderReviewPrompt();
            case 'GENERATING': return renderLoading();
            case 'RESULT': return renderResult();
            default: return renderHome();
        }
    };
    
    return (
        <main className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 md:p-8 bg-gray-900 font-sans">
          {renderContent()}
        </main>
    );
};

export default App;
