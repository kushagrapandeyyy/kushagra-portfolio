const vertexSource = `
  attribute vec2 position;
  varying vec2 viewportUV;

  void main() {
    viewportUV = vec2(position.x + 1.0, 1.0 - position.y) * 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const fragmentSource = `
  precision highp float;
  varying vec2 viewportUV;
  uniform sampler2D videoFrame;
  uniform vec2 frameSize;
  uniform vec4 frameBounds;

  void main() {
    vec2 uv = viewportUV * frameBounds.xy + frameBounds.zw;
    vec2 pixel = uv * frameSize;

    // Continue the clip's 16-pixel dither, using its unobstructed upper-left patch.
    vec2 patch = vec2(64.0) + mod(pixel, vec2(16.0));
    vec3 background = texture2D(videoFrame, patch / frameSize).rgb;
    background *= mix(0.85, 0.59, clamp(uv.y, 0.0, 1.0));

    // Bring in the portrait gradually and discard the dark background baked into the clip.
    float coverage = smoothstep(0.0, 0.14, min(uv.x, 1.0 - uv.x))
      * smoothstep(0.0, 0.12, uv.y) * smoothstep(0.0, 0.19, 1.0 - uv.y);
    if (coverage > 0.0) {
      vec2 offset = 4.0 / frameSize;
      vec3 average = (
        texture2D(videoFrame, uv + offset).rgb
        + texture2D(videoFrame, uv - offset).rgb
        + texture2D(videoFrame, uv + vec2(offset.x, -offset.y)).rgb
        + texture2D(videoFrame, uv + vec2(-offset.x, offset.y)).rgb
      ) * 0.25;
      float luma = dot(average, vec3(0.2126, 0.7152, 0.0722));
      float subject = smoothstep(0.08, 0.17, luma);
      vec3 portrait = texture2D(videoFrame, uv).rgb;
      background = mix(background, portrait, coverage * subject);
    }

    gl_FragColor = vec4(background, 1.0);
  }
`;

export function renderPortraitVideo(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  onFallback: () => void,
) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  if (!gl || !video.videoWidth || !video.videoHeight) return;

  function compile(context: WebGLRenderingContext, type: number, source: string) {
    const shader = context.createShader(type);
    if (shader) {
      context.shaderSource(shader, source);
      context.compileShader(shader);
    }
    return shader;
  }

  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  const dispose = () => {
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
  };

  if (!vertex || !fragment || !program || !buffer || !texture) {
    dispose();
    return;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, "position");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose();
    return;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform2f(gl.getUniformLocation(program, "frameSize"), video.videoWidth, video.videoHeight);
  const frameBounds = gl.getUniformLocation(program, "frameBounds");

  const resize = () => {
    const viewport = canvas.getBoundingClientRect();
    const frame = video.getBoundingClientRect();
    if (!viewport.width || !viewport.height || !frame.width || !frame.height) return;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(viewport.width * scale);
    canvas.height = Math.round(viewport.height * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform4f(
      frameBounds,
      viewport.width / frame.width,
      viewport.height / frame.height,
      (viewport.left - frame.left) / frame.width,
      (viewport.top - frame.top) / frame.height,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const uploadFrame = () => {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  try {
    uploadFrame();
  } catch {
    dispose();
    return;
  }
  if (gl.getError() !== gl.NO_ERROR) {
    dispose();
    return;
  }
  resize();

  const usesVideoCallback = typeof video.requestVideoFrameCallback === "function";
  let pendingFrame = 0;
  let lastTime = video.currentTime;
  let stopped = false;
  const observer = new ResizeObserver(resize);
  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (usesVideoCallback) video.cancelVideoFrameCallback(pendingFrame);
    else window.cancelAnimationFrame(pendingFrame);
    observer.disconnect();
    canvas.removeEventListener("webglcontextlost", fallback);
    dispose();
  };

  const fallback = () => {
    stop();
    onFallback();
  };

  const draw = () => {
    if (stopped) return;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && (usesVideoCallback || video.currentTime !== lastTime)) {
      try {
        uploadFrame();
      } catch {
        fallback();
        return;
      }
      lastTime = video.currentTime;
    }
    pendingFrame = usesVideoCallback ? video.requestVideoFrameCallback(draw) : window.requestAnimationFrame(draw);
  };

  observer.observe(canvas);
  observer.observe(video);
  canvas.addEventListener("webglcontextlost", fallback);
  draw();
  return stop;
}
