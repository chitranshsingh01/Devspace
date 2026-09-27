import './App.css'
import { Editor } from "@monaco-editor/react"
import { MonacoBinding } from "y-monaco"
import { useRef, useMemo, useState, useEffect } from "react"
import * as Y from "yjs"
import { SocketIOProvider } from "y-socket.io"

function App() {
  const editorRef = useRef(null)

  const [userName, setuserName] = useState(()=>{
    return new URLSearchParams(window.location.search).get("username") || ""
  })

  const [users, setusers] = useState([]);

  const ydoc=useMemo(()=>new Y.Doc(),[]);
  const yText=useMemo(()=> ydoc.getText("monaco"),[ydoc]);

  const handleMount= (editor)=>{
    editorRef.current=editor;

  }

  const handleJoin=(e)=>{
    e.preventDefault();
    setuserName(e.target.username.value);
    window.history.pushState({},"","?username="+ e.target.username.value)
  }

  useEffect(()=>{
    if(userName && editorRef.current){

         const provider = new SocketIOProvider("http://localhost:3000", "monaco", ydoc,{
      autoConnect:true
    })

    provider.awareness.setLocalStateField("user",{ userName })

    provider.awareness.on("change",()=>{
      const states=Array.from(provider.awareness.getStates().values());
      setusers(states.map(state=>state.user).filter(user=>Boolean(user.userName)));
    })


    const binding = new MonacoBinding(
      yText,
      editorRef.current.getModel(),
      new Set([editorRef.current]),
      provider.awareness
    )

    }
  },[
    editorRef.current,
    userName

  ])

  if(!userName){
    return (
      <main className='h-screen w-full bg-gray-900 flex gap-4 p-4 items-center justify-center'>
        <form 
        onSubmit={handleJoin}
        className='flex flex-col gap-4'>
          <input type='text' 
          placeholder='enter your username'
          className='p-2 rounded-b-lg bg-gray-800 text-white'
          name="username"
          // value={userName}
          // onChange={setuserName(e.target.value)}
          ></input>
          <button className='p-2 rounded-lg bg-amber-50 text-gray-950 font-bold'
          >Join</button>
        </form>
      </main>
    )
  }

  return (
    <main className='h-screen w-full bg-gray-900 flex gap-4 p-4'>
      <aside className='h-full w-1/4 bg-amber-50 rounded-lg'></aside>
      <section className='w-3/4 bg-neutral-800 overflow-hidden'>
      <Editor
      height="100%"
      defaultLanguage='javascript'
      defaultValue='//some comments'
      theme='vs-dark'
      onMount={handleMount}
      />
        </section>  
    </main>
  )
}

export default App
