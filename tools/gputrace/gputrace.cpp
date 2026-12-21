// gputrace.dll - the GPU timeline of a CUDA process: no rebuild, no administrator rights.
//   set CUDA_INJECTION64_PATH=<this dll>   set GPUTRACE_OUT=<prefix>
// Writes <prefix>.<pid>.rec (40 bytes a kernel or copy), .names and .clock (CUPTI's clock against Unix time). CUPTI hands
// over full buffers only, so the last 256 KiB of records are lost when the process ends.
#include <windows.h>
#include <cupti.h>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <mutex>
#include <string>
#include <unordered_map>

namespace {
struct Rec { uint64_t start, end, bytes; uint32_t name, stream, corr, kind; };
std::mutex mu;
std::unordered_map<std::string, uint32_t> ids;
FILE *rec, *names, *clk;

uint32_t id_of(const char* n) {
    auto [it, fresh] = ids.try_emplace(n ? n : "?", (uint32_t) ids.size());
    if (fresh) { fprintf(names, "%s\n", it->first.c_str()); fflush(names); }
    return it->second;
}
void stamp() {
    uint64_t t = 0; cuptiGetTimestamp(&t);
    FILETIME f; GetSystemTimePreciseAsFileTime(&f);
    const uint64_t u = (((uint64_t) f.dwHighDateTime << 32) | f.dwLowDateTime) - 116444736000000000ull;
    fprintf(clk, "%llu %llu\n", (unsigned long long) t, (unsigned long long) u * 100); fflush(clk);
}
void CUPTIAPI want(uint8_t** b, size_t* n, size_t* max) { *n = 256 << 10; *b = (uint8_t*) _aligned_malloc(*n, 8); *max = 0; }
void CUPTIAPI done(CUcontext ctx, uint32_t sid, uint8_t* b, size_t, size_t valid) {
    std::lock_guard<std::mutex> g(mu);
    CUpti_Activity* a = nullptr;
    while (cuptiActivityGetNextRecord(b, valid, &a) == CUPTI_SUCCESS) {
        Rec r{};
        if (a->kind == CUPTI_ACTIVITY_KIND_CONCURRENT_KERNEL || a->kind == CUPTI_ACTIVITY_KIND_KERNEL) {
            auto* k = (CUpti_ActivityKernel13*) a;
            r = {k->start, k->end, 0, id_of(k->name), k->streamId, k->correlationId, 0};
        } else if (a->kind == CUPTI_ACTIVITY_KIND_MEMCPY) {
            auto* m = (CUpti_ActivityMemcpy6*) a;
            char n[32]; snprintf(n, sizeof n, "[copy %d]", (int) m->copyKind);
            r = {m->start, m->end, m->bytes, id_of(n), m->streamId, m->correlationId, 1};
        } else continue;
        fwrite(&r, sizeof r, 1, rec);
    }
    size_t lost = 0; cuptiActivityGetNumDroppedRecords(ctx, sid, &lost);
    if (lost) fprintf(stderr, "gputrace: %zu records lost\n", lost);
    fflush(rec); stamp(); _aligned_free(b);
}
}  // namespace

extern "C" __declspec(dllexport) int InitializeInjection() {
    const char* p = getenv("GPUTRACE_OUT");
    const std::string base = std::string(p ? p : "gputrace") + "." + std::to_string(GetCurrentProcessId());
    rec = fopen((base + ".rec").c_str(), "wb"); names = fopen((base + ".names").c_str(), "wb"); clk = fopen((base + ".clock").c_str(), "wb");
    if (!rec || !names || !clk) return 0;
    // Blackwell's hardware timestamps: the instrumented path stalls the first launch on the N1X
    CUptiResult e = cuptiActivityEnableHWTrace(1);
    if (e == CUPTI_SUCCESS) e = cuptiActivityRegisterCallbacks(want, done);
    if (e == CUPTI_SUCCESS) e = cuptiActivityEnable(CUPTI_ACTIVITY_KIND_CONCURRENT_KERNEL);
    if (e == CUPTI_SUCCESS) e = cuptiActivityEnable(CUPTI_ACTIVITY_KIND_MEMCPY);
    if (e == CUPTI_SUCCESS) e = cuptiActivityFlushPeriod(250);
    fprintf(stderr, "gputrace: %s -> %s\n", e == CUPTI_SUCCESS ? "on" : "CUPTI error", base.c_str());
    stamp();
    return e == CUPTI_SUCCESS;
}
