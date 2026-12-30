// This sandbox has no same-origin access, stored profiles, or camera permission.
(async()=>{
  const send=data=>parent.postMessage(data,'*');
  try{
    const base='https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights';
    const nets=faceapi.nets;
    await Promise.all([nets.tinyFaceDetector,nets.faceLandmark68TinyNet,nets.faceRecognitionNet].map(net=>net.loadFromUri(base)));
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    window.onmessage=async e=>{
      if(e.source!==parent||!(e.data instanceof ImageBitmap))return;
      try{
        canvas.width=e.data.width;canvas.height=e.data.height;
        ctx.drawImage(e.data,0,0);e.data.close();
        const options=new faceapi.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:.58});
        const faces=await faceapi.detectAllFaces(canvas,options).withFaceLandmarks(true).withFaceDescriptors();
        ctx.clearRect(0,0,canvas.width,canvas.height);
        if(faces.length!==1)return send({count:faces.length});
        const {box}=faces[0].detection;
        send({count:1,x:(box.x+box.width/2)/canvas.width,size:box.width/canvas.width,vector:Array.from(faces[0].descriptor)});
      }catch{send({error:true});}
    };
    send({ready:true});
  }catch{send({error:true});}
})();
