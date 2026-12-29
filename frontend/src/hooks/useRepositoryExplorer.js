import { useCallback, useEffect, useState } from 'react'
import {
  getClassDetails,
  getClassSource,
  getFileSource,
  getRepositoryStructure,
} from '../api/explorer.js'
import { getRepository } from '../api/repositories.js'

export function useRepositoryExplorer(repositoryId, initialParams = {}) {
  const [repository, setRepository] = useState(null)
  const [structure, setStructure] = useState(null)
  const [isLoadingHeader, setIsLoadingHeader] = useState(true)
  const [headerError, setHeaderError] = useState('')

  const [selectedPackage, setSelectedPackage] = useState('')
  const [pathQuery, setPathQuery] = useState('')

  const [selectedFileId, setSelectedFileId] = useState(initialParams.fileId || null)
  const [selectedClassId, setSelectedClassId] = useState(initialParams.classId || null)
  const [highlightRange, setHighlightRange] = useState(() => {
    if (initialParams.startLine) {
      return {
        startLine: Number(initialParams.startLine),
        endLine: Number(initialParams.endLine || initialParams.startLine),
      }
    }
    return null
  })

  const [classDetails, setClassDetails] = useState(null)
  const [isLoadingDetails, setIsLoadingDetails] = useState(false)
  const [detailsError, setDetailsError] = useState('')

  const [sourceData, setSourceData] = useState(null)
  const [isLoadingSource, setIsLoadingSource] = useState(false)
  const [sourceError, setSourceError] = useState('')
  const [sourceMode, setSourceMode] = useState('file')

  useEffect(() => {
    const controller = new AbortController()
    setIsLoadingHeader(true)
    setHeaderError('')

    Promise.all([
      getRepository(repositoryId, { signal: controller.signal }),
      getRepositoryStructure(repositoryId, { signal: controller.signal }),
    ])
      .then(([repoData, structureData]) => {
        setRepository(repoData)
        setStructure(structureData)
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setHeaderError(err?.message || 'Failed to load repository structure.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingHeader(false)
        }
      })

    return () => controller.abort()
  }, [repositoryId])

  const loadFileSource = useCallback(
    async (fileId, range = null) => {
      setIsLoadingSource(true)
      setSourceError('')
      setSourceMode('file')
      try {
        const data = await getFileSource(repositoryId, fileId)
        setSourceData(data)
        setHighlightRange(range)
      } catch (err) {
        setSourceData(null)
        setSourceError(err?.message || 'Failed to load source file.')
      } finally {
        setIsLoadingSource(false)
      }
    },
    [repositoryId]
  )

  const selectFile = useCallback(
    (file, range = null) => {
      if (!file?.id) {
        return
      }
      setSelectedFileId(file.id)
      setSelectedClassId(null)
      setClassDetails(null)
      setDetailsError('')
      loadFileSource(file.id, range)
    },
    [loadFileSource]
  )

  const selectClass = useCallback(
    async (classId, { preferFullFile = false } = {}) => {
      if (!classId) {
        return
      }
      setSelectedClassId(classId)
      setIsLoadingDetails(true)
      setDetailsError('')
      setIsLoadingSource(true)
      setSourceError('')

      try {
        const details = await getClassDetails(repositoryId, classId)
        setClassDetails(details)
        setSelectedFileId(details.sourceFileId)

        const classRange =
          details.startLine != null
            ? {
                startLine: details.startLine,
                endLine: details.endLine ?? details.startLine,
              }
            : null

        try {
          if (preferFullFile && details.sourceFileId) {
            setSourceMode('file')
            const fileSource = await getFileSource(repositoryId, details.sourceFileId)
            setSourceData(fileSource)
            setHighlightRange(classRange)
          } else {
            setSourceMode('class')
            const classSource = await getClassSource(repositoryId, classId)
            setSourceData(classSource)
            setHighlightRange(null)
          }
        } catch (srcErr) {
          setSourceData(null)
          setSourceError(srcErr?.message || 'Source code is unavailable for this class.')
        }
      } catch (err) {
        setClassDetails(null)
        setDetailsError(err?.message || 'Failed to load class details.')
        setSourceData(null)
      } finally {
        setIsLoadingDetails(false)
        setIsLoadingSource(false)
      }
    },
    [repositoryId]
  )

  useEffect(() => {
    if (initialParams.classId) {
      selectClass(initialParams.classId)
    } else if (initialParams.fileId) {
      const range = initialParams.startLine
        ? {
            startLine: Number(initialParams.startLine),
            endLine: Number(initialParams.endLine || initialParams.startLine),
          }
        : null
      loadFileSource(initialParams.fileId, range)
    }
  }, [initialParams.classId, initialParams.fileId, initialParams.startLine, initialParams.endLine, loadFileSource, selectClass])

  const openFullFileForClass = useCallback(() => {
    if (!classDetails?.sourceFileId) {
      return
    }
    const range =
      classDetails.startLine != null
        ? {
            startLine: classDetails.startLine,
            endLine: classDetails.endLine ?? classDetails.startLine,
          }
        : null
    loadFileSource(classDetails.sourceFileId, range)
  }, [classDetails, loadFileSource])

  const updatePackageFilter = useCallback((pkgName) => {
    setSelectedPackage(pkgName || '')
  }, [])

  return {
    repository,
    structure,
    isLoadingHeader,
    headerError,
    selectedPackage,
    setSelectedPackage: updatePackageFilter,
    pathQuery,
    setPathQuery,
    selectedFileId,
    selectedClassId,
    highlightRange,
    classDetails,
    isLoadingDetails,
    detailsError,
    sourceData,
    sourceMode,
    isLoadingSource,
    sourceError,
    selectFile,
    selectClass,
    openFullFileForClass,
  }
}
