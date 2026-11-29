import React, { useState, useEffect, useCallback } from 'react';
import traffixLogo from './assets/logoo.png';
import {
  LayoutDashboard,
  Video,
  Activity,
  Sliders,
  Settings,
  Bell,
  ShieldCheck,
  Car,
  Cpu,
  Zap,
  RefreshCw,
  Navigation,
  Radio,
  TrendingUp,
  AlertTriangle,
  Play,
  Pause,
  Server,
} from 'lucide-react';

const VIDEO_SOURCES = [
  'http://192.168.1.27:81/stream',
  'videos/my_traffic.mp4',
  'videos/My_Traffic1.mp4',
  'videos/sb1.mp4',
  'videos/video1.mp4',
  'videos/video2.mp4',
  'videos/video3.mp4',
  'videos/video4.mp4',
];

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isLiveActive, setIsLiveActive] = useState(true);
  const [vehicleCount, setVehicleCount] = useState({ cars: 842, trucks: 215, buses: 120, bikes: 251 });
  const [modelFps] = useState(30);

  // Backend connection & stream visual states
  const [backendConnected, setBackendConnected] = useState(false);
  const [isStreamPaused, setIsStreamPaused] = useState(false);
  const [streamVersion, setStreamVersion] = useState(0);
  const [isUpdatingSource, setIsUpdatingSource] = useState(false);
  const [streamError, setStreamError] = useState(false);

  // States for YOLOv11 + XGBoost (Port 8000)
  const [yoloData, setYoloData] = useState({
    vehicle_count: '--',
    traffic_density: '--%',
    congestion_level: 'LOADING',
    predicted_vehicle_count: '--',
    predicted_congestion_level: 'LOADING',
    accident_detected: false,
    accident_count: 0,
    emergency_detected: false,
    forecast_alert: 'NORMAL_FLOW',
  });
  const [selectedVideoSource, setSelectedVideoSource] = useState('videos/sb1.mp4');

  const [trafficLights, setTrafficLights] = useState([
    { id: 'INT-01', name: 'Main St & 5th Ave', status: 'Optimized', timing: '45s Green', density: 'High (82%)', mode: 'Auto' },
    { id: 'INT-02', name: 'Broadway & 42nd St', status: 'Optimized', timing: '30s Green', density: 'Moderate (54%)', mode: 'Auto' },
    { id: 'INT-03', name: 'Park Avenue & 72nd', status: 'Synchronized', timing: '60s Green', density: 'Low (28%)', mode: 'Auto' },
    { id: 'INT-04', name: 'State Route 101 Jct', status: 'Manual Override', timing: '90s Green', density: 'Critical (94%)', mode: 'Manual' },
  ]);

  const [notification, setNotification] = useState({ show: false, message: '', type: 'info' });

  const triggerAlert = useCallback((message, type = 'info') => {
    setNotification({ show: true, message, type });
    setTimeout(() => {
      setNotification({ show: false, message: '', type: 'info' });
    }, 3500);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
      if (isLiveActive) {
        setVehicleCount((prev) => ({
          cars: prev.cars + Math.floor(Math.random() * 7) - 3,
          trucks: prev.trucks + Math.floor(Math.random() * 3) - 1,
          buses: prev.buses + Math.floor(Math.random() * 2),
          bikes: prev.bikes + Math.floor(Math.random() * 5) - 2,
        }));
      }
    }, 1500);

    // Fetch metrics from YOLOv11 + XGBoost (Port 8000)
    const fetchYoloData = async () => {
      try {
        const res = await fetch('http://localhost:8000/traffic-data');
        if (res.ok) {
          const data = await res.json();
          setYoloData((prev) => ({ ...prev, ...data }));
          setBackendConnected(true);
          setStreamError(false);
        } else {
          setBackendConnected(false);
        }
      } catch (e) {
        setBackendConnected(false);
      }
    };

    fetchYoloData();
    const yoloInterval = setInterval(() => {
      fetchYoloData();
    }, 1000);

    return () => {
      clearInterval(timer);
      clearInterval(yoloInterval);
    };
  }, [isLiveActive]);

  const applyVideoChange = async () => {
    setIsUpdatingSource(true);
    try {
      const res = await fetch('http://localhost:8000/change-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ video_name: selectedVideoSource }),
      });
      if (res.ok) {
        setStreamVersion((prev) => prev + 1);
        setStreamError(false);
        setIsStreamPaused(false);
        triggerAlert(`YOLOv11 source changed to: ${selectedVideoSource}`, 'success');
        const streamImgs = document.querySelectorAll('#integrated-yolo-stream');
        streamImgs.forEach((img) => {
          img.src = '';
          setTimeout(() => {
            img.src = `http://localhost:8000/video-feed?t=${Date.now()}`;
          }, 200);
        });
      }
    } catch (err) {
      triggerAlert('Failed to connect to Python backend on port 8000.', 'error');
    } finally {
      setIsUpdatingSource(false);
    }
  };

  const toggleLightMode = (id) => {
    setTrafficLights((prev) =>
      prev.map((light) => {
        if (light.id === id) {
          const newMode = light.mode === 'Auto' ? 'Manual' : 'Auto';
          triggerAlert(`Intersection ${id} switched to ${newMode} mode`);
          return {
            ...light,
            mode: newMode,
            status: newMode === 'Manual' ? 'Manual Override' : 'Optimized',
          };
        }
        return light;
      })
    );
  };

  const getAlternativeIntersection = () => {
    const freeOrLow = trafficLights.find(
      (light) => light.mode === 'Auto' && (light.density.startsWith('Low') || light.density.startsWith('Moderate'))
    );
    return freeOrLow || trafficLights.find((light) => light.id === 'INT-03') || trafficLights[0];
  };
  const suggestedIntersection = getAlternativeIntersection();

  const videoStreamSrc =
    streamVersion === 0
      ? 'http://localhost:8000/video-feed'
      : `http://localhost:8000/video-feed?v=${streamVersion}`;

  const renderVideoPlayer = (showStreamBadge = false) => (
    <div className="relative aspect-video rounded-xl bg-slate-900 border border-slate-200 overflow-hidden flex items-center justify-center">
      {showStreamBadge && (
        <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded bg-slate-950/85 text-cyan-400 text-xs font-mono border border-slate-800 flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              backendConnected && !isStreamPaused ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
            }`}
          />
          {isStreamPaused ? 'STREAM PAUSED' : 'LIVE YOLOv11 DETECTION STREAM'}
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsStreamPaused((prev) => !prev)}
        className="absolute top-3 right-3 z-10 px-2.5 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-900 text-white text-xs font-medium border border-slate-700 flex items-center gap-1.5 cursor-pointer transition"
      >
        {isStreamPaused ? (
          <Play className="w-3.5 h-3.5 text-emerald-400" />
        ) : (
          <Pause className="w-3.5 h-3.5 text-amber-400" />
        )}
        {isStreamPaused ? 'Resume' : 'Pause'}
      </button>

      {isStreamPaused ? (
        <div className="text-center text-slate-400 space-y-2 p-6">
          <Pause className="w-10 h-10 mx-auto text-slate-500" />
          <p className="text-sm font-medium text-slate-300">Video Stream Paused</p>
          <p className="text-xs text-slate-500">Click Resume to reconnect to YOLOv11 MJPEG feed</p>
        </div>
      ) : streamError ? (
        <div className="text-center text-slate-400 space-y-3 p-6">
          <AlertTriangle className="w-10 h-10 mx-auto text-amber-400" />
          <p className="text-sm font-semibold text-slate-200">Unable to load YOLOv11 Video Stream</p>
          <p className="text-xs text-slate-400 max-w-md">
            Ensure your FastAPI server is running on{' '}
            <span className="font-mono text-cyan-400">http://localhost:8000</span>
          </p>
          <button
            type="button"
            onClick={() => {
              setStreamError(false);
              setStreamVersion((prev) => prev + 1);
            }}
            className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold cursor-pointer"
          >
            Retry Stream
          </button>
        </div>
      ) : (
        <img
          id="integrated-yolo-stream"
          src={videoStreamSrc}
          alt="Integrated Live Stream"
          onError={() => setStreamError(true)}
          className="w-full h-full object-contain"
        />
      )}
    </div>
  );

  return (
    <div className="flex h-screen bg-slate-100 text-slate-800 font-sans overflow-hidden">
      {/* Notification Toast */}
      {notification.show && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 bg-white px-4 py-3 rounded-xl shadow-xl animate-bounce border ${
            notification.type === 'error'
              ? 'border-red-400 text-red-700'
              : 'border-cyan-500/40 text-cyan-700'
          }`}
        >
          {notification.type === 'error' ? (
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
          ) : (
            <Zap className="w-5 h-5 text-cyan-600 shrink-0" />
          )}
          <span className="text-sm font-medium">{notification.message}</span>
        </div>
      )}

      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-slate-100 border-r border-slate-800 flex flex-col justify-between hidden md:flex shadow-lg shrink-0">
        <div>
          <div className="h-28 flex items-center justify-center px-3 py-2 border-b border-slate-800 bg-slate-900">
            <div className="w-full h-full px-2 py-1 rounded-xl flex items-center justify-center">
              <img
                src={traffixLogo}
                alt="TRAFFIX — Smart Traffic AI"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="max-h-24 w-auto max-w-full object-contain"
              />
            </div>
          </div>

          <nav className="p-4 space-y-1.5">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'yolo', label: 'YOLOv11 Feed', icon: Video, badge: 'YOLOv11' },
              { id: 'density', label: 'Density Analysis', icon: Activity },
              { id: 'lights', label: 'Traffic Light Controls', icon: Sliders },
              { id: 'routes', label: 'Route Recommendations', icon: Navigation },
              { id: 'settings', label: 'System Settings', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-5 h-5 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 m-4 rounded-xl bg-slate-950 border border-slate-800 text-slate-300">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-400">YOLOv11 Inference</span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-mono ${
                backendConnected ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  backendConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {backendConnected ? 'ACTIVE' : 'OFFLINE'}
            </span>
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                backendConnected ? 'bg-emerald-400 w-[96.8%]' : 'bg-amber-400 w-1/4'
              }`}
            />
          </div>
          <div className="flex justify-between items-center mt-2 text-[11px] text-slate-400 font-mono">
            <span>Accuracy: 96.8%</span>
            <span>{modelFps} FPS</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Top Header */}
        <header className="h-20 bg-white border-b border-slate-200 px-6 lg:px-8 flex items-center justify-between sticky top-0 z-40 shadow-sm shrink-0">
          <div className="flex items-center gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800 capitalize flex items-center gap-2">
                {activeTab === 'dashboard'
                  ? 'System Overview & Control Center'
                  : activeTab === 'yolo'
                  ? 'YOLOv11 Real-Time Object Detection & XGBoost Forecast'
                  : activeTab === 'density'
                  ? 'Traffic Density Analytics'
                  : activeTab === 'lights'
                  ? 'Intersection Signal Controller'
                  : activeTab === 'routes'
                  ? 'AI Route Optimization Engine'
                  : 'System Configuration'}
              </h2>
              <p className="text-xs text-slate-500">Autonomous Traffic Optimization &amp; Signal Timing System</p>
            </div>
          </div>

          <div className="flex items-center gap-3 lg:gap-4">
            <div
              className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono ${
                backendConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
            >
              <Server className="w-3.5 h-3.5" />
              <span>{backendConnected ? 'API Connected' : 'API Disconnected'}</span>
            </div>

            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-cyan-700">
              <Radio className="w-3.5 h-3.5 text-cyan-600 animate-pulse" />
              <span>{currentTime.toLocaleTimeString()}</span>
            </div>

            <button
              type="button"
              onClick={() => triggerAlert('All 12 traffic nodes operating at optimal synchronization.')}
              className="relative p-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cyan-500" />
            </button>

            <div className="flex items-center gap-3 pl-3 lg:pl-4 border-l border-slate-200">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center font-bold text-white shadow-md">
                AD
              </div>
              <div className="hidden lg:block text-left">
                <div className="text-sm font-semibold text-slate-800">Admin Operator</div>
                <div className="text-xs text-emerald-600 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  System Supervisor
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Dashboard Body */}
        <main className="p-6 lg:p-8 space-y-8 bg-slate-100">
          {yoloData.accident_detected && (
            <div className="p-5 rounded-2xl bg-red-50 border-2 border-red-400 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-extrabold text-red-700 uppercase tracking-wide">
                  Accident Alert — {yoloData.accident_count || 1} Accident(s) Detected on Current Path
                </div>
                <p className="text-xs text-red-800">
                  Recommended Alternative Intersection:{' '}
                  <strong>
                    {suggestedIntersection.name} ({suggestedIntersection.id})
                  </strong>{' '}
                  — Status: <strong>{suggestedIntersection.density}</strong> ({suggestedIntersection.timing}) to reach
                  the same destination faster.
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerAlert(`Rerouted via ${suggestedIntersection.name} (${suggestedIntersection.id})`)}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition cursor-pointer shrink-0"
              >
                Use Alternative Intersection
              </button>
            </div>
          )}

          {yoloData.emergency_detected && !yoloData.accident_detected && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-400 text-amber-800 text-xs font-bold flex items-center justify-between">
              <span>EMERGENCY OVERRIDE ACTIVE — Green signal extended to maximum priority for emergency vehicles.</span>
              <span className="font-mono">{yoloData.forecast_alert}</span>
            </div>
          )}

          {/* OVERVIEW METRICS CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm relative overflow-hidden group hover:border-cyan-400 transition-all">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Total Vehicles Detected
                </span>
                <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-100 flex items-center justify-center text-cyan-600">
                  <Car className="w-5 h-5" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-800 font-mono mb-1">
                {yoloData.vehicle_count}
              </div>
              <div className="flex items-center gap-2 text-xs text-emerald-600">
                <span className="font-medium">Live from YOLOv11</span>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm relative overflow-hidden group hover:border-amber-400 transition-all">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Avg Traffic Density
                </span>
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
                  <Activity className="w-5 h-5" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-800 font-mono mb-1">
                {yoloData.traffic_density}
              </div>
              <div className="flex items-center gap-2 text-xs text-amber-600">
                <span className="font-medium">Real-time telemetry</span>
              </div>
            </div>

            {/* XGBoost Forecast Metric Card */}
            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm relative overflow-hidden group hover:border-indigo-400 transition-all">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  XGBoost Forecast
                </span>
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-indigo-600 font-mono mb-1">
                {yoloData.predicted_vehicle_count}
              </div>
              <div className="flex items-center gap-2 text-xs text-indigo-600">
                <span className="font-medium">Predicted Congestion: {yoloData.predicted_congestion_level}</span>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm relative overflow-hidden group hover:border-blue-400 transition-all">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  YOLOv11 Model Accuracy
                </span>
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                  <Cpu className="w-5 h-5" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-800 font-mono mb-1">96.8%</div>
              <div className="flex items-center gap-2 text-xs text-blue-600">
                <span className="font-medium">mAP @ 0.50</span>
                <span className="text-slate-400">Real-time weights</span>
              </div>
            </div>
          </div>

          {/* DASHBOARD TAB VIEW */}
          {activeTab === 'dashboard' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-6">
                <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
                      <h3 className="text-base font-bold text-slate-800">
                        Live YOLOv11 Object Detection Feed [Integrated]
                      </h3>
                    </div>
                  </div>

                  {renderVideoPlayer(false)}
                </div>
              </div>

              {/* Right Col: Traffic Light Control Quick Panel */}
              <div className="space-y-6">
                <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-base font-bold text-slate-800">Intersection Control Status</h3>
                    <button
                      type="button"
                      onClick={() => triggerAlert('Global AI timing synchronization broadcasted.')}
                      className="text-xs text-cyan-600 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Force Sync
                    </button>
                  </div>

                  <div className="space-y-4">
                    {trafficLights.map((light) => (
                      <div
                        key={light.id}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 transition-all"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-mono text-cyan-700 font-bold">{light.id}</span>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                              light.mode === 'Auto'
                                ? 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                                : 'bg-amber-100 text-amber-700 border border-amber-300'
                            }`}
                          >
                            {light.status}
                          </span>
                        </div>
                        <div className="font-semibold text-slate-800 text-sm mb-3">{light.name}</div>
                        <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
                          <span>
                            Density: <strong className="text-slate-800">{light.density}</strong>
                          </span>
                          <span>
                            Timing: <strong className="text-cyan-700">{light.timing}</strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleLightMode(light.id)}
                          className={`w-full py-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                            light.mode === 'Auto'
                              ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                              : 'bg-amber-500 text-white font-bold hover:bg-amber-600 shadow-md'
                          }`}
                        >
                          Mode: {light.mode} (Click to toggle)
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* YOLOv11 TAB VIEW */}
          {activeTab === 'yolo' && (
            <div className="space-y-6">
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">
                      Smart Traffic Monitoring - YOLOv11 &amp; XGBoost AI
                    </h3>
                    <p className="text-xs text-slate-500">
                      Connected to Python Backend API &bull; Live Stream Active
                    </p>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <label htmlFor="video-select" className="text-xs font-medium text-slate-600">
                      Select Traffic Source:
                    </label>
                    <select
                      id="video-select"
                      value={selectedVideoSource}
                      onChange={(e) => setSelectedVideoSource(e.target.value)}
                      className="bg-white border border-slate-300 text-slate-800 text-sm rounded-lg p-2 outline-none cursor-pointer"
                    >
                      {VIDEO_SOURCES.map((source) => (
                        <option key={source} value={source}>
                          {source.startsWith('http') ? `ESP32-CAM (${source})` : source.replace('videos/', '')}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isUpdatingSource}
                      onClick={applyVideoChange}
                      className="px-4 py-2 bg-cyan-600 text-white rounded-lg text-sm font-semibold hover:bg-cyan-700 disabled:opacity-60 transition shadow-md cursor-pointer"
                    >
                      {isUpdatingSource ? 'Applying...' : 'Apply Source'}
                    </button>
                  </div>
                </div>

                <div className="mb-6">{renderVideoPlayer(true)}</div>

                {/* Live Real-time Metrics */}
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                  Live YOLOv11 Metrics
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-6">
                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center shadow-sm">
                    <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
                      Detected Vehicles
                    </h3>
                    <div className="text-4xl font-extrabold text-slate-800 font-mono">
                      {yoloData.vehicle_count}
                    </div>
                  </div>

                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center shadow-sm">
                    <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
                      Traffic Density
                    </h3>
                    <div className="text-4xl font-extrabold text-cyan-600 font-mono">
                      {yoloData.traffic_density}
                    </div>
                  </div>

                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center shadow-sm">
                    <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
                      Congestion Level
                    </h3>
                    <div className="mt-2">
                      <span
                        className={`inline-block px-4 py-1.5 rounded-full text-sm font-bold tracking-wider font-mono ${
                          yoloData.congestion_level === 'LOW'
                            ? 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                            : yoloData.congestion_level === 'MODERATE'
                            ? 'bg-amber-100 text-amber-700 border border-amber-300'
                            : yoloData.congestion_level === 'HIGH'
                            ? 'bg-red-100 text-red-700 border border-red-300'
                            : 'bg-slate-200 text-slate-700 border border-slate-300'
                        }`}
                      >
                        {yoloData.congestion_level}
                      </span>
                    </div>
                  </div>
                </div>

                {/* XGBoost Forecasting Panel */}
                <h4 className="text-xs font-bold text-indigo-500 uppercase tracking-wider mb-3">
                  XGBoost AI Forecast
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl">
                  <div className="p-6 rounded-xl bg-white border border-indigo-100 text-center shadow-sm">
                    <h3 className="text-xs font-medium text-indigo-500 uppercase tracking-wider mb-2">
                      Predicted Vehicle Count
                    </h3>
                    <div className="text-4xl font-extrabold text-indigo-600 font-mono">
                      {yoloData.predicted_vehicle_count}
                    </div>
                  </div>

                  <div className="p-6 rounded-xl bg-white border border-indigo-100 text-center shadow-sm">
                    <h3 className="text-xs font-medium text-indigo-500 uppercase tracking-wider mb-2">
                      Predicted Congestion
                    </h3>
                    <div className="mt-2">
                      <span
                        className={`inline-block px-4 py-1.5 rounded-full text-sm font-bold tracking-wider font-mono ${
                          yoloData.predicted_congestion_level === 'LOW'
                            ? 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                            : yoloData.predicted_congestion_level === 'MODERATE'
                            ? 'bg-amber-100 text-amber-700 border border-amber-300'
                            : yoloData.predicted_congestion_level === 'HIGH'
                            ? 'bg-red-100 text-red-700 border border-red-300'
                            : 'bg-slate-200 text-slate-700 border border-slate-300'
                        }`}
                      >
                        {yoloData.predicted_congestion_level}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 text-center text-xs text-slate-500 font-mono border-t border-slate-200 pt-4">
                  Active Source: <span className="text-cyan-600 font-bold">{selectedVideoSource}</span> | Backend
                  Status:{' '}
                  <span
                    className={`font-bold ${
                      backendConnected ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {backendConnected ? 'Connected (Port 8000)' : 'Disconnected (Port 8000)'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* OTHER TAB PLACEHOLDERS */}
          {activeTab !== 'dashboard' && activeTab !== 'yolo' && (
            <div className="p-8 rounded-2xl bg-white border border-slate-200 shadow-sm text-center">
              <h3 className="text-lg font-bold text-slate-800 capitalize mb-2">{activeTab} Module</h3>
              <p className="text-xs text-slate-500">Module active and integrated with main telemetry processor.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}