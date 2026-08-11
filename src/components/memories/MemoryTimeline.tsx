import { MemoryCard } from '@/components/memories/MemoryCard'
import { DangerAction } from '@/components/ui/DangerAction'
import { deleteMemory } from '@/server/actions/memories'
import { Reveal } from '@/components/ui/Reveal'
import type { MemoryView } from '@/server/queries/memories'

/**
 * The month's memories, strung along the same thread that runs through the
 * rest of the site: a hairline down the left with a bead at each one.
 */
export function MemoryTimeline({
  memories,
  viewerId,
}: {
  memories: MemoryView[]
  viewerId: string
}) {
  return (
    <ol className="relative flex flex-col gap-6 pl-6 sm:pl-10">
      {/* the thread */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 left-[3px] top-3 w-px sm:left-[7px]"
        style={{
          background:
            'linear-gradient(180deg, hsl(var(--hue-b) 80% 70% / 0.5), hsl(var(--hue-b) 60% 60% / 0.12))',
        }}
      />

      {memories.map((memory, index) => (
        <li key={memory.id} className="relative">
          {/* the bead */}
          <span
            aria-hidden="true"
            className="absolute -left-6 top-3 size-[7px] rounded-full sm:-left-10 sm:size-[15px] sm:border-[5px] sm:border-night-950"
            style={{
              background: `hsl(${memory.authorHue} 85% 74%)`,
              boxShadow: `0 0 10px 1px hsl(${memory.authorHue} 85% 66% / 0.6)`,
            }}
          />

          <Reveal delay={Math.min(index * 60, 400)}>
            <MemoryCard
              memory={memory}
              tilt={index % 2 === 0 ? -0.25 : 0.25}
              action={
                memory.authorId === viewerId ? (
                  <DangerAction
                    action={deleteMemory}
                    id={memory.id}
                    tone="paper"
                    label="delete"
                    confirmLabel="delete it?"
                  />
                ) : null
              }
            />
          </Reveal>
        </li>
      ))}
    </ol>
  )
}
