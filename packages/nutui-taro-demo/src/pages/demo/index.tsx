import { useMemo, useState } from 'react'
import Taro from '@tarojs/taro'
import { Image, Input, ScrollView, Text, View } from '@tarojs/components'
import packageJson from '@/packages/../../package.json'
import { DEMO_COMPONENTS, DEMO_GROUPS, DemoItemMeta } from './demos-registry'
import '../../app.scss'
import styles from './index.module.scss'

const ALL_ITEMS: DemoItemMeta[] = DEMO_GROUPS.reduce<DemoItemMeta[]>(
  (acc, group) => acc.concat(group.items),
  []
)

const NO_SCROLL_VIEW_DEMOS = new Set(['overlay', 'popover', 'safearea', 'tour'])

function getStatusBarHeight(): number {
  try {
    const info =
      typeof Taro?.getSystemInfoSync === 'function'
        ? (Taro.getSystemInfoSync() as any)
        : null
    const height = Number(info?.statusBarHeight ?? info?.safeArea?.top ?? 0)
    if (Number.isFinite(height) && height > 0) {
      return height
    }
  } catch {
    // 忽略系统信息读取异常，走兜底高度
  }
  return process.env.TARO_ENV === 'dynamic' ? 44 : 0
}

function resolveInitialKey(props: any): string | null {
  const fromProps = props?.comp || props?.component
  const fromRouter = Taro.getCurrentInstance?.()?.router?.params?.comp
  const raw = String(fromProps || fromRouter || '')
    .trim()
    .toLowerCase()
  return raw && DEMO_COMPONENTS[raw] ? raw : null
}

export default function NutUIDemoHub(props: any) {
  const [activeKey, setActiveKey] = useState<string | null>(() =>
    resolveInitialKey(props)
  )
  const [keyword, setKeyword] = useState('')
  const statusBarHeight = useMemo(() => getStatusBarHeight(), [])

  const filteredGroups = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    if (!q) return DEMO_GROUPS
    return DEMO_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.key.includes(q) ||
          item.cName.toLowerCase().includes(q)
      ),
    })).filter((group) => group.items.length > 0)
  }, [keyword])

  const activeMeta = useMemo(() => {
    if (!activeKey) return null
    return ALL_ITEMS.find((item) => item.key === activeKey) || null
  }, [activeKey])

  const activeIndex = useMemo(() => {
    if (!activeKey) return -1
    return ALL_ITEMS.findIndex((item) => item.key === activeKey)
  }, [activeKey])

  const handleStep = (offset: number) => {
    if (!ALL_ITEMS.length || activeIndex < 0) return
    const nextIndex =
      (activeIndex + offset + ALL_ITEMS.length) % ALL_ITEMS.length
    setActiveKey(ALL_ITEMS[nextIndex].key)
  }

  if (activeKey && DEMO_COMPONENTS[activeKey]) {
    const ActiveDemo = DEMO_COMPONENTS[activeKey]
    return (
      <View className={styles.page}>
        <View
          className={styles.statusBar}
          style={{ height: `${statusBarHeight}px` }}
        />
        <View className={styles.navBar}>
          <View className={styles.navBtn} onClick={() => setActiveKey(null)}>
            <Text className={styles.navBtnText}>返回列表</Text>
          </View>
          <Text className={styles.navTitle}>
            {activeMeta ? `${activeMeta.name} ${activeMeta.cName}` : activeKey}
          </Text>
          <View className={styles.navActions}>
            <View className={styles.navStepBtn} onClick={() => handleStep(-1)}>
              <Text className={styles.navBtnText}>上一个</Text>
            </View>
            <View className={styles.navStepBtn} onClick={() => handleStep(1)}>
              <Text className={styles.navBtnText}>下一个</Text>
            </View>
          </View>
        </View>
        {NO_SCROLL_VIEW_DEMOS.has(activeKey) ? (
          <ScrollView scrollY className={styles.demoStage}>
            <ActiveDemo key={activeKey} />
          </ScrollView>
        ) : (
          <View className={styles.demoStage}>
            <ActiveDemo key={activeKey} />
          </View>
        )}
      </View>
    )
  }

  return (
    <View className={styles.page}>
      <View
        className={styles.statusBar}
        style={{ height: `${statusBarHeight}px` }}
      />
      <ScrollView scrollY className={styles.scroll}>
        <View className={styles.header}>
          <Image
            className={styles.logo}
            src="https://img14.360buyimg.com/imagetools/jfs/t1/117879/25/28831/6279/6329723bE66715a2f/5f099b8feca9e8cc.png"
          />
          <View className={styles.headerInfo}>
            <Text className={styles.title}>NutUI React</Text>
            <Text className={styles.subtitle}>
              Taro Dynamic 全量组件示例 · v{packageJson?.version}（共{' '}
              {ALL_ITEMS.length} 个）
            </Text>
          </View>
        </View>

        <View className={styles.searchWrap}>
          <View className={styles.searchBox}>
            <Input
              className={styles.searchInput}
              placeholder="搜索组件名或中文名（如 button / 按钮）"
              value={keyword}
              onInput={(e: any) => setKeyword(e?.detail?.value ?? '')}
            />
            {keyword ? (
              <Text className={styles.clearBtn} onClick={() => setKeyword('')}>
                清除
              </Text>
            ) : null}
          </View>
        </View>

        <View className={styles.listBody}>
          {filteredGroups.length === 0 ? (
            <View className={styles.emptyText}>未找到匹配的组件 Demo</View>
          ) : (
            filteredGroups.map((group) => (
              <View key={group.enName} className={styles.group}>
                <View className={styles.groupTitle}>
                  {group.name}（{group.items.length}）
                </View>
                {group.items.map((item) => (
                  <View
                    key={item.key}
                    className={styles.itemCard}
                    onClick={() => setActiveKey(item.key)}
                  >
                    <Text className={styles.itemName}>{item.name}</Text>
                    <View className={styles.itemRight}>
                      <Text className={styles.itemCName}>{item.cName}</Text>
                      <Text className={styles.itemArrow}>›</Text>
                    </View>
                  </View>
                ))}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  )
}
